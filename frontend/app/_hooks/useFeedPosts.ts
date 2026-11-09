import { useEffect, useState } from "react";

import { API } from "@/lib/api/endpoints";
import { type PostRes } from "@/lib/api/types";

/** Posts loaded, the latest ones. */
const POSTS_SHOWN = 20;

/**
 * Hook that loads the latest posts of every artist, for the feed. Not filtered yet.
 *
 * @returns the posts, `undefined` while loading, `null` if they couldn't be loaded.
 *
 * @example
 * const posts = useFeedPosts();
 */
export function useFeedPosts() {
    const [posts, setPosts] = useState<PostRes[] | null>();

    useEffect(() => {
        let current = true;
        API.listPosts({ limit: POSTS_SHOWN })
            .then(({ posts: loaded }) => { if (current) setPosts(loaded); })
            .catch((error) => {
                console.warn("Couldn't load the feed:", error);
                if (current) setPosts(null);
            });
        return () => { current = false; };
    }, []);

    return posts;
}
