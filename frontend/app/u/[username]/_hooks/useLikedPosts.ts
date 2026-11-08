import { API } from "../../../../lib/api/endpoints";
import type { PostRes } from "../../../../lib/api/types";
import { usePagedList } from "./usePagedList";

/**
 * Loads the posts liked by a user, one page at a time, the latest liked first.
 *
 * @param username user whose likes are loaded.
 * @param isOwn whether it's the logged in user, who may see their own even if hidden.
 * `undefined` waits without loading.
 *
 * @example
 * const { posts, loadMore } = useLikedPosts(username, isOwn);
 */
export function useLikedPosts(username: string | undefined, isOwn: boolean | undefined) {
    const { items, ...list } = usePagedList<PostRes, number>(
        username && isOwn !== undefined ? `${isOwn}:${username}` : null,
        async (after) => {
            const page = isOwn ? await API.listMyLikedPosts({ after }) : await API.listLikedPosts(username!, { after });
            return { items: page.posts, nextCursor: page.nextCursor };
        },
        "Couldn't load liked posts",
    );

    return { posts: items, ...list };
}
