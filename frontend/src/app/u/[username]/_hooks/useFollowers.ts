import { usePagedList } from "@/hooks/usePagedList";
import { API } from "@/lib/api/endpoints";
import { type UserRes } from "@/lib/api/types";

/**
 * Hook that loads the followers of the logged artist, one page at a time. Only the artist can
 * list them.
 *
 * @example
 * const { followers, loadMore } = useFollowers();
 */
export function useFollowers() {
    const { items, ...list } = usePagedList<UserRes, string>(
        "followers:me",
        async (after) => {
            const page = await API.listMyFollowers({ after });
            return { items: page.followers, nextCursor: page.nextCursor };
        },
        "Couldn't load the followers",
    );

    return { followers: items, ...list };
}
