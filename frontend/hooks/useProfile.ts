import { useEffect, useMemo, useRef, useState } from "react";

import { useLoggedUser } from "@/hooks/useLoggedUser";
import { type UserRes } from "@/lib/api/types";
import { UserCache } from "@/lib/userCache";

/** A loaded profile and the username it was loaded for. */
interface Loaded {
    username: string;
    profile: UserRes | null;
}

/**
 * Hook that provides someone's public profile. Profiles are shared (see `UserCache`): each one is
 * loaded with a single request the first time any hook asks for that username. The logged in
 * user's own comes from its account instead (see `useLoggedUser`), so changing its name or
 * picture shows everywhere straight away. To change it, see `useLoggedUserDisplayName` and
 * `useLoggedUserAvatar`.
 *
 * @param username user to load.
 * @returns the profile, `undefined` while loading, `null` if there's no such user. Also `null`
 * if the backend couldn't be reached.
 *
 * @example
 * const profile = useProfile("oscar");
 */
export function useProfile(username: string): UserRes | null | undefined {

    // The logged in user's own profile, from its account
    const me = useLoggedUser();
    const isMe = me?.username === username;
    const own = useMemo<UserRes | undefined>(
        () => me && isMe ? { username: me.username, name: me.name, avatarUrl: me.avatarUrl } : undefined,
        [me, isMe]
    );

    // Someone else's profile. Results for an older username are ignored, so changing it goes
    // back to loading without resetting anything
    const [loaded, setLoaded] = useState<Loaded>();

    // Username already requested, so each one is loaded once: not again on re-renders, nor
    // when React runs the effect twice (Strict Mode)
    const requested = useRef<string>(undefined);

    useEffect(() => {
        if (isMe || requested.current === username) return;
        requested.current = username;

        // An answer for a username that's no longer asked for would hide the current one
        UserCache.load(username).then((profile) => { if (requested.current === username) setLoaded({ username, profile }); });
    }, [isMe, username]);

    if (own) return own;
    return loaded?.username === username ? loaded.profile : undefined;
}
