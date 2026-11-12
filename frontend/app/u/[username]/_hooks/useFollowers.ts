import { usePagedList } from "@/hooks/usePagedList";
import { API } from "@/lib/api/endpoints";
import { type UserRes } from "@/lib/api/types";

/**
 * Hook that loads the followers of an artist, one page at a time. Only the artist itself gets
 * them: for anyone else the list stays empty.
 *
 * @param username artist whose followers are loaded.
 *
 * @example
 * const { followers, loadMore } = useFollowers(username);
 */
export function useFollowers(username: string) {
    const { items, ...list } = usePagedList<UserRes, string>(
        `followers:${username}`,
        async (after) => {
            const page = await API.getFollowers(username, { after });
            return "followers" in page
                ? { items: page.followers, nextCursor: page.nextCursor }
                : { items: [], nextCursor: null };
        },
        "Couldn't load the followers",
    );

    return { followers: items, ...list };
}
