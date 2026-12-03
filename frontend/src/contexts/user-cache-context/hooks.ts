"use client";

import { useContext, useEffect, useMemo, useRef, useState } from "react";

// Not from its index: that has `SessionProvider`, which uses this file
import { useSession } from "@/contexts/session-context/hooks";
import { type UserRes } from "@/lib/api/types";

import { UserCacheContext } from "./context";
import { type UserCacheValue } from "./types";

// ---- Cache ----

/**
 * Hook that gives the shared profiles, to load or keep one by hand. Prefer the hooks below to
 * show them. Only inside a `UserCacheProvider`.
 *
 * @returns see `UserCacheValue`.
 *
 * @example
 * const { store } = useUserCache();
 * store(user);
 */
export function useUserCache(): UserCacheValue {
    const cache = useContext(UserCacheContext);
    if (!cache) throw new Error("The user cache hooks must be used inside a UserCacheProvider");
    return cache;
}

// ---- Profiles ----

/** A loaded profile and the username it was loaded for. */
interface LoadedProfile {
    username: string;
    profile: UserRes | null;
}

/**
 * Hook that provides someone's public profile. Profiles are shared (see `UserCacheProvider`): each
 * one is loaded with a single request the first time any hook asks for that username. The logged
 * in user's own comes from its account instead (see `useSession`), so changing its name or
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

    const { load } = useUserCache();

    // The logged in user's own profile, from its account
    const me = useSession();
    const isMe = me?.username === username;
    const own = useMemo<UserRes | undefined>(
        () => me && isMe ? { username: me.username, name: me.name, avatarUrl: me.avatarUrl } : undefined,
        [me, isMe]
    );

    // Someone else's profile. Results for an older username are ignored, so changing it goes
    // back to loading without resetting anything
    const [loaded, setLoaded] = useState<LoadedProfile>();

    // Username already requested, so each one is loaded once: not again on re-renders, nor
    // when React runs the effect twice (Strict Mode)
    const requested = useRef<string>(undefined);

    useEffect(() => {
        if (isMe || requested.current === username) return;
        requested.current = username;

        // An answer for a username that's no longer asked for would hide the current one
        load(username).then((profile) => { if (requested.current === username) setLoaded({ username, profile }); });
    }, [isMe, username, load]);

    if (own) return own;
    return loaded?.username === username ? loaded.profile : undefined;
}

/**
 * Hook that gives the names of some users, e.g. the artists of a post. Each profile is loaded
 * once and shared by every page (see `UserCacheProvider`), so the same user in many places is
 * asked for only once.
 *
 * @param usernames users whose names are wanted.
 * @returns their names, in the same order. A username stands in for its name until it loads,
 * or if it can't be.
 *
 * @example
 * const names = useUserNames(post.artists);
 */
export function useUserNames(usernames: string[]) {

    const { load } = useUserCache();

    // Names loaded so far, by username
    const [names, setNames] = useState<Record<string, string>>({});
    // A new array on every render would load them again: a string only changes with them
    const key = usernames.join(",");

    useEffect(() => {
        let current = true;
        const wanted = key ? key.split(",") : [];
        Promise.all(wanted.map((username) => load(username))).then((profiles) => {
            if (!current) return;
            const loaded: Record<string, string> = {};
            profiles.forEach((profile) => { if (profile) loaded[profile.username] = profile.name; });
            setNames((prev) => ({ ...prev, ...loaded }));
        });
        return () => { current = false; };
    }, [key, load]);

    return usernames.map((username) => names[username] ?? username);
}
