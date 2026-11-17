import { useEffect, useState } from "react";

import { usePagedList } from "@/hooks/usePagedList";
import { API } from "@/lib/api/endpoints";
import { type ModeratedUserRes } from "@/lib/api/types";

/** Wait after the last key before searching, so typing doesn't search on every letter. */
const DEBOUNCE_MS = 300;

/** Moderation flags of a user, as they're changed here. */
type Flags = Pick<ModeratedUserRes, "isAdmin" | "isBanned">;

/**
 * Hook that lists, for the admins, every user with their moderation flags, sorted by username and
 * one page at a time. The search waits a moment after the last change of `text` before loading
 * again. Flags changed here are shown at once, without loading the list again.
 *
 * @param text text the username or the name must contain, ignoring case. Empty for everyone.
 * @param banned only banned users (`true`), only the rest (`false`), or both (`null`).
 * @returns the list as `usePagedList` gives it (`users` are its items), plus:
 * - `total`: how many match. `undefined` while loading.
 * - `setFlags`: shows a user with new flags, e.g. once banned.
 *
 * @example
 * const { users, loadMore, setFlags } = useModeratedUsers(search, null);
 */
export function useModeratedUsers(text: string, banned: boolean | null) {

    const [query, setQuery] = useState(text.trim());
    const [total, setTotal] = useState<{ key: string; value: number }>();
    const [flags, setFlags] = useState<Record<string, Flags>>({});

    useEffect(() => {
        const timer = setTimeout(() => setQuery(text.trim()), DEBOUNCE_MS);
        return () => clearTimeout(timer);
    }, [text]);

    const key = `users:${banned}:${query}`;
    const { items, ...list } = usePagedList<ModeratedUserRes, string>(
        key,
        async (after) => {
            const page = await API.listUsers({ q: query || undefined, banned: banned ?? undefined, after });
            if (!after) setTotal({ key, value: page.total });
            return { items: page.users as ModeratedUserRes[], nextCursor: page.nextCursor };
        },
        "Couldn't load the users",
    );

    return {
        users: items.map((user) => ({ ...user, ...flags[user.username] })),
        total: total?.key === key ? total.value : undefined,
        setFlags: (username: string, changes: Flags) => setFlags((prev) => ({ ...prev, [username]: changes })),
        ...list,
    };
}
