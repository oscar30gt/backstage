import { useEffect, useState } from "react";

import { API } from "@/lib/api/endpoints";
import { type PostRes } from "@/lib/api/types";

/**
 * Hook that loads the latest posts of an artist.
 *
 * @param username artist whose posts are loaded.
 * @returns the posts, `undefined` while loading. Empty if they couldn't be loaded.
 *
 * @example
 * const posts = useArtistPosts(profile.username);
 */
export function useArtistPosts(username: string) {
    const [posts, setPosts] = useState<PostRes[]>();

    useEffect(() => {
        let current = true;
        setPosts(undefined);
        API.listPosts({ artists: [username], limit: 20 })
            .then(({ posts: loaded }) => { if (current) setPosts(loaded); })
            .catch((error) => {
                console.warn(`Couldn't load the posts of ${username}:`, error);
                if (current) setPosts([]);
            });
        return () => { current = false; };
    }, [username]);

    return posts;
}
