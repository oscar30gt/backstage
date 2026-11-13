import { useEffect, useState } from "react";

import { API } from "@/lib/api/endpoints";
import { type ListPostsQuery, type PostRes } from "@/lib/api/types";

/** Posts loaded, the latest ones. */
const POSTS_SHOWN = 20;

/**
 * Hook that loads the latest posts of every artist for the feed, matching the filters of
 * `query`. They load again from scratch when the filters change.
 *
 * @param query filters of the posts, e.g. `toPostsQuery(filters)`. `null` waits without loading,
 * e.g. while the filters are read.
 * @returns the posts, `undefined` while loading, `null` if they couldn't be loaded.
 *
 * @example
 * const posts = useFeedPosts(toPostsQuery(filters));
 */
export function useFeedPosts(query: ListPostsQuery | null) {
    const [posts, setPosts] = useState<PostRes[] | null>();
    // A new object every render would load them again: a string only changes with the filters
    const key = query && JSON.stringify(query);

    useEffect(() => {
        if (key === null) return;
        let current = true;
        setPosts(undefined);
        API.listPosts({ ...JSON.parse(key) as ListPostsQuery, limit: POSTS_SHOWN })
            .then(({ posts: loaded }) => { if (current) setPosts(loaded); })
            .catch((error) => {
                console.warn("Couldn't load the feed:", error);
                if (current) setPosts(null);
            });
        return () => { current = false; };
    }, [key]);

    return posts;
}
