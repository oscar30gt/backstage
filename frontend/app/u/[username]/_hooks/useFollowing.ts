import { API } from "../../../../lib/api/endpoints";
import type { UserRes } from "../../../../lib/api/types";
import { usePagedList } from "./usePagedList";

/**
 * Loads the artists followed by a user, one page at a time.
 *
 * @param username user whose follows are loaded.
 * @param isOwn whether it's the logged in user, who may see their own even if hidden.
 * `undefined` waits without loading.
 *
 * @example
 * const { artists, loadMore } = useFollowing(username, isOwn);
 */
export function useFollowing(username: string | undefined, isOwn: boolean | undefined) {
    const { items, ...list } = usePagedList<UserRes, string>(
        username && isOwn !== undefined ? `${isOwn}:${username}` : null,
        async (after) => {
            const page = isOwn ? await API.listMyFollowing({ after }) : await API.listFollowing(username!, { after });
            return { items: page.following, nextCursor: page.nextCursor };
        },
        "Couldn't load following",
    );

    return { artists: items, ...list };
}
