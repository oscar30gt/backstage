"use client";

import { useContext, useEffect, useState } from "react";

import { type PostRes } from "@/lib/api/types";

import { PostCacheContext } from "./context";
import { type PostCacheValue } from "./types";

// ---- Cache ----

/**
 * Hook that gives the shared posts, to load or keep one by hand. Prefer `usePost` to show one.
 * Only inside a `PostCacheProvider`.
 *
 * @returns see `PostCacheValue`.
 *
 * @example
 * const { store } = usePostCache();
 * store(post);
 */
export function usePostCache(): PostCacheValue {
    const cache = useContext(PostCacheContext);
    if (!cache) throw new Error("The post cache hooks must be used inside a PostCacheProvider");
    return cache;
}

// ---- Posts ----

/** A loaded post and the id it was loaded for. */
interface LoadedPost {
    id: number;
    post: PostRes | null;
}

/**
 * Hook that provides a post. Posts are shared (see `PostCacheProvider`): each one is loaded with
 * a single request the first time it's asked for.
 *
 * @param id post to load.
 * @returns the post, `undefined` while loading, `null` if there's no such post. Also `null` if
 * the backend couldn't be reached.
 *
 * @example
 * const post = usePost(date.post);
 */
export function usePost(id: number): PostRes | null | undefined {

    const { load } = usePostCache();
    // A result for an older id is ignored, so changing it goes back to loading
    const [loaded, setLoaded] = useState<LoadedPost>();

    useEffect(() => {
        let current = true;
        load(id).then((post) => { if (current) setLoaded({ id, post }); });
        return () => { current = false; };
    }, [id, load]);

    return loaded?.id === id ? loaded.post : undefined;
}
