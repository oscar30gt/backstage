import { SetStateAction, useCallback, useEffect, useRef, useState } from "react";
import { Account } from "../lib/account";
import { API, ApiError } from "../lib/api/endpoints";
import type { AccountRes, UserRes } from "../lib/api/types";

/** A loaded profile and the username it was loaded for. */
type Loaded = { username: string; profile: UserRes | null };

/** Changes the profile, see `update` in `useProfile`. */
type UpdateProfile<P extends UserRes> = (action: SetStateAction<P>) => Promise<P>;

/** The account of the logged in user (with its roles and settings), see below. */
export function useProfile(): readonly [AccountRes | null | undefined, UpdateProfile<AccountRes>];

/** Someone's public profile, see below. */
export function useProfile(username: string): readonly [UserRes | null | undefined, UpdateProfile<UserRes>];

/**
 * Provides a hook-based interface to a user's profile. Loads it
 * when the component mounts, and again if `username` changes. Modifying it will
 * update the backend and, once it answers, show the new profile.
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
    // Results for an older username are ignored, so changing it goes back to loading
    // without resetting anything
    const [loaded, setLoaded] = useState<Loaded>();
    // Same value, for `update` to read the latest one, like a useState updater gets it
    const latest = useRef<Loaded>(undefined);

    const store = useCallback((value: Loaded) => {
        latest.current = value;
        setLoaded(value);
    }, []);

    useEffect(() => {
        let current = true;
        // "me" can't be a username: they're at least 3 characters long
        const load = username === "me" ? Account.current() : API.getUser(username).then((data) => data.user);
        load
            .catch((e) => {
                // No such user, or it's banned
                if (e instanceof ApiError && e.status === 404) return null;
                console.warn(`Couldn't load the profile of ${username}:`, e);
                return null;
            })
            .then((profile) => { if (current) store({ username, profile }); });
        return () => { current = false; };
    }, [username, store]);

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
        const prev = latest.current?.username === username ? latest.current.profile : undefined;
        if (prev === undefined) throw new Error("The profile is still loading");
        if (prev === null) throw new Error("There's no profile to change");

        const next = typeof action === "function" ? action(prev) : action;
        if (next.username !== prev.username) throw new Error("The username can't be changed");

        // Changes are saved to /me, which would change yours instead: check first
        if (username !== "me" && (await Account.load())?.username !== prev.username) {
            throw new Error("You can only change your own profile");
        }

        let saved = prev;
        if (next.avatarUrl !== prev.avatarUrl) {
            saved = await Account.setAvatar(next.avatarUrl, prev.avatarUrl);
        }
        if (next.name !== prev.name) saved = (await API.editMyProfile({ name: next.name })).user;
        if (saved === prev) return prev;

        // Ignored if `username` changed in the meantime: it belongs to another profile
        store({ username, profile: saved });
        return saved;
    }, [username, store]);

    const profile = loaded?.username === username ? loaded.profile : undefined;
    return [profile, update] as const;
}
