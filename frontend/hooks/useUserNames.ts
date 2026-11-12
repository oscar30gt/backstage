import { useEffect, useState } from "react";

import { UserCache } from "@/lib/userCache";

/**
 * Hook that gives the names of some users, e.g. the artists of a post. Each profile is loaded
 * once and shared by every page (see `UserCache`), so the same user in many places is asked for
 * only once.
 *
 * Browser only.
 *
 * @param usernames users whose names are wanted.
 * @returns their names, in the same order. A username stands in for its name until it loads,
 * or if it can't be.
 *
 * @example
 * const names = useUserNames(post.artists);
 */
export function useUserNames(usernames: string[]) {

    // Names loaded so far, by username
    const [names, setNames] = useState<Record<string, string>>({});
    // A new array on every render would load them again: a string only changes with them
    const key = usernames.join(",");

    useEffect(() => {
        let current = true;
        const wanted = key ? key.split(",") : [];
        Promise.all(wanted.map((username) => UserCache.load(username))).then((profiles) => {
            if (!current) return;
            const loaded: Record<string, string> = {};
            profiles.forEach((profile) => { if (profile) loaded[profile.username] = profile.name; });
            setNames((prev) => ({ ...prev, ...loaded }));
        });
        return () => { current = false; };
    }, [key]);

    return usernames.map((username) => names[username] ?? username);
}
