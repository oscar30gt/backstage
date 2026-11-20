import { useState } from "react";

import { usePagedList } from "@/hooks/usePagedList";
import { API } from "@/lib/api/endpoints";
import { type ModeratedUserRes } from "@/lib/api/types";

/**
 * Hook that loads, for the admins, the users with a pending artist request, sorted by username
 * and one page at a time, each with when they asked (`requestedAt`). Requests handled here are
 * hidden without loading the list again.
 *
 * @returns the list as `usePagedList` gives it (`users` are its items), plus:
 * - `total`: how many are pending, minus the ones handled here. `undefined` while loading.
 * - `hideUser`: hides one user, e.g. once their request is accepted or rejected.
 *
 * @example
 * const { users, loadMore, hideUser } = useArtistRequests();
 */
export function useArtistRequests() {

    const [total, setTotal] = useState<number>();
    const [hidden, setHidden] = useState<string[]>([]);

    const { items, ...list } = usePagedList<ModeratedUserRes, string>(
        "artist-requests",
        async (after) => {
            const page = await API.listUsers({ pending_request: true, after });
            if (!after) setTotal(page.total);
            return { items: page.users as ModeratedUserRes[], nextCursor: page.nextCursor };
        },
        "Couldn't load the artist requests",
    );

    const users = items.filter((user) => !hidden.includes(user.username));

    return {
        users,
        total: total === undefined ? undefined : Math.max(0, total - (items.length - users.length)),
        hideUser: (username: string) => setHidden((usernames) => [...usernames, username]),
        ...list,
    };
}
