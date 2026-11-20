import { useState } from "react";

import { usePagedList } from "@/hooks/usePagedList";
import { API } from "@/lib/api/endpoints";
import { type UserRes } from "@/lib/api/types";

/**
 * Hook that loads the users the logged user blocks, sorted by username and one page at a time.
 * Users unblocked here are hidden without loading the list again.
 *
 * @returns the list as `usePagedList` gives it (`users` are its items), plus:
 * - `total`: how many it blocks, minus the ones unblocked here. `undefined` while loading.
 * - `hideUser`: hides one user, e.g. once unblocked.
 *
 * @example
 * const { users, loadMore, hideUser } = useBlockedUsers();
 */
export function useBlockedUsers() {

    const [total, setTotal] = useState<number>();
    const [hidden, setHidden] = useState<string[]>([]);

    const { items, ...list } = usePagedList<UserRes, string>(
        "blocked",
        async (after) => {
            const page = await API.listMyBlocked({ after });
            if (!after) setTotal(page.total);
            return { items: page.blocked, nextCursor: page.nextCursor };
        },
        "Couldn't load the blocked users",
    );

    const users = items.filter((user) => !hidden.includes(user.username));

    return {
        users,
        total: total === undefined ? undefined : Math.max(0, total - (items.length - users.length)),
        hideUser: (username: string) => setHidden((usernames) => [...usernames, username]),
        ...list,
    };
}
