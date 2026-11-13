import { API, ApiError } from "./api/endpoints";
import { type PostRes } from "./api/types";

/**
 * Posts, each loaded once and shared by every page, so a list showing the same post many
 * times (e.g. the dates of a tour in the search) asks for it only once. Static only.
 *
 * Browser only.
 */
export class PostCache {

    /** Each post asked for, as it loads: `null` when there's no such post (or its artist is banned). */
    private static posts = new Map<number, Promise<PostRes | null>>();

    private constructor() { }

    /**
     * A post, loaded the first time it's asked for. A failure other than a missing post isn't
     * kept, so the next call tries again.
     * @returns the post, or `null` if there's no such post or it couldn't be loaded.
     */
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

    /** Keeps a post the backend just gave, e.g. in a search. */
    static store(post: PostRes) {
        PostCache.posts.set(post.id, Promise.resolve(post));
    }
}
