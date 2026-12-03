import { API, ApiError } from "@/lib/api/endpoints";
import { type PostRes } from "@/lib/api/types";

/**
 * Where the posts of `PostCacheProvider` are kept, each loaded once and shared by every page.
 * Static only. Don't import it from outside this folder: it's used through `usePostCache` and
 * the other hooks.
 *
 * Browser only.
 */
export class PostCache {

    /** Each post asked for, as it loads: `null` when there's no such post (or its artist is banned). */
    private static posts = new Map<number, Promise<PostRes | null>>();

    private constructor() { }

    /** See `load` in `PostCacheValue`. */
    static load(id: number): Promise<PostRes | null> {
        const cached = PostCache.posts.get(id);
        if (cached) return cached;

        const loading = API.getPost(id)
            .then((data) => data.post)
            .catch((e) => {
                if (e instanceof ApiError && e.status === 404) return null;
                console.warn(`Couldn't load the post ${id}:`, e);
                PostCache.posts.delete(id);
                return null;
            });
        PostCache.posts.set(id, loading);
        return loading;
    }

    /** See `store` in `PostCacheValue`. */
    static store(post: PostRes) {
        PostCache.posts.set(post.id, Promise.resolve(post));
    }
}
