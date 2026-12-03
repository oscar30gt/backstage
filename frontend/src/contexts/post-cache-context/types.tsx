import { type ReactNode } from "react";

import { type PostRes } from "@/lib/api/types";

/**
 * The posts shared by `PostCacheProvider`. Its functions never change, so they're safe as
 * dependencies of an effect. Browser only.
 */
export interface PostCacheValue {

    /**
     * A post, loaded the first time it's asked for. A failure other than a missing post isn't
     * kept, so the next call tries again.
     *
     * @returns the post, or `null` if there's no such post or it couldn't be loaded.
     */
    load: (id: number) => Promise<PostRes | null>;

    /**
     * Keeps a post the backend just gave, e.g. in a search.
     */
    store: (post: PostRes) => void;
}

/**
 * Props for the `PostCacheProvider` component.
 */
export interface PostCacheProviderProps {

    /**
     * What can read the posts.
     */
    children: ReactNode;
}
