import { type SetStateAction, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { Account } from "@/lib/account";
import { AccountCache } from "@/lib/accountCache";
import { API, ApiError } from "@/lib/api/endpoints";
import { type AccountRes, type UserRes } from "@/lib/api/types";

/** A loaded profile and the username it was loaded for. */
interface Loaded {
    username: string;
    profile: UserRes | null;
}

/** Changes the profile, see `update` in `useProfile`. */
type UpdateProfile<P extends UserRes> = (action: SetStateAction<P>) => Promise<P>;

/** Others' profiles aren't shared: there's nothing to listen to. */
const noSubscription = () => () => { };
const noValue = () => undefined;

/** The account of the logged in user (with its roles and settings), see below. */
export function useProfile(): readonly [AccountRes | null | undefined, UpdateProfile<AccountRes>];

/** Someone's public profile, see below. */
export function useProfile(username: string): readonly [UserRes | null | undefined, UpdateProfile<UserRes>];

/**
 * Hook that provides a user's profile. Your own account (`"me"`) is shared by every hook
 * (see `AccountCache`): loaded with a single request the first time it's used, it shows
 * straight away on every page after that. Someone else's is loaded by each hook with a single
 * request when the component mounts, and again only if `username` changes.
 * Modifying it will update the backend and, once it answers, show the new profile (no reload).
 *
 * @param username user to load, or `"me"` (default). Without it, the profile is the whole
 * account of the logged in user (`AccountRes`).
 * @returns [profile, update] where:
 * - `profile`: `undefined` while loading, `null` if there's no such user, or nobody is
 *      logged in for `"me"`. Also `null` if the backend couldn't be reached.
 * - `update`: makes changes to the profile (only the fields that can be changed via API). 
 *      This function won't work if the profile is `null` or `undefined`, 
 *      and it will be rejected by the backend if trying to modify another user's
 *      profile rather than your own.
 *
 * @example
 * const [me, updateMe] = useProfile();
 * const [profile] = useProfile("oscar");
 * await updateMe(prev => ({ ...prev, avatarUrl: pickedUrl }));
 */
export function useProfile(username = "me") {
    // "me" can't be a username: they're at least 3 characters long
    const isMe = username === "me";

    // Your own account, from the shared one. Not even listened to for someone else's
    const account = useSyncExternalStore(
        isMe ? AccountCache.subscribe : noSubscription,
        isMe ? AccountCache.get : noValue,
        noValue,
    );

    // Someone else's profile. Results for an older username are ignored, so changing it goes
    // back to loading without resetting anything
    const [loaded, setLoaded] = useState<Loaded>();
    // Same value, for `update` to read the latest one, like a useState updater gets it
    const latest = useRef<Loaded>(undefined);

    const store = useCallback((value: Loaded) => {
        latest.current = value;
        setLoaded(value);
    }, []);

    // Username already requested, so each one is loaded once: not again on re-renders, nor
    // when React runs the effect twice (Strict Mode)
    const requested = useRef<string>(undefined);

    useEffect(() => {
        if (isMe || requested.current === username) return;
        requested.current = username;

        API.getUser(username)
            .then((data) => data.user)
            .catch((e) => {
                // No such user, or it's banned
                if (!(e instanceof ApiError && e.status === 404)) console.warn(`Couldn't load the profile of ${username}:`, e);
                return null;
            })
            // An answer for a username that's no longer asked for would hide the current one
            .then((profile) => { if (requested.current === username) store({ username, profile }); });
    }, [isMe, username, store]);

    /**
     * Like a useState setter: takes the new profile, or a function from the current one.
     * Only the fields that changed are sent: the picture through `Account.setAvatar` (uploaded
     * if local, old one deleted, `null` removes it), and the name through `API.editMyProfile`.
     * Nothing changed: no request.
     * @returns the profile the backend saved, now shown.
     * @throws {Error} if there's no profile, the username changes, or it isn't your own
     * profile; and whatever those methods throw. Nothing changes then.
     */
    const update = useCallback(async (action: SetStateAction<UserRes>) => {
        const prev = isMe ? AccountCache.get() : latest.current?.username === username ? latest.current.profile : undefined;
        if (prev === undefined) throw new Error("The profile is still loading");
        if (prev === null) throw new Error("There's no profile to change");

        const next = typeof action === "function" ? action(prev) : action;
        if (next.username !== prev.username) throw new Error("The username can't be changed");

        // Changes are saved to /me, which would change yours instead: check first
        if (!isMe && (await Account.load())?.username !== prev.username) {
            throw new Error("You can only change your own profile");
        }

        let saved: AccountRes | null = null;
        if (next.avatarUrl !== prev.avatarUrl) {
            saved = await Account.setAvatar(next.avatarUrl, prev.avatarUrl);
        }
        if (next.name !== prev.name) saved = (await API.editMyProfile({ name: next.name })).user;
        if (!saved) return prev;

        // It's your account: every page showing it gets the new one
        AccountCache.update(saved);
        // Ignored if `username` changed in the meantime: it belongs to another profile
        if (!isMe) store({ username, profile: saved });
        return saved;
    }, [isMe, username, store]);

    const profile = isMe ? account : loaded?.username === username ? loaded.profile : undefined;
    return [profile, update] as const;
}
