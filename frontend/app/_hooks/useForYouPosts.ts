import { useCallback, useEffect, useRef, useState } from "react";

import { API } from "@/lib/api/endpoints";
import { type PostRes } from "@/lib/api/types";

/** Posts asked for each time, the first ones and every time more are loaded. */
const POSTS_DRAWN = 20;

/** Most ids sent as already seen, the backend's limit: the latest ones loaded. */
const MAX_SEEN = 500;

/**
 * Hook that loads the For You feed: posts with upcoming dates drawn by the backend, weighted by
 * what the logged user likes and follows. There are no pages: `loadMore` draws more, leaving out
 * those already loaded. It starts again from scratch when the logged user changes (logging in or out).
 *
 * @param enabled whether to load it, e.g. only while no filter is applied. Disabled, it waits.
 * @param username username of the logged user, `null` when logged out, or `undefined` while
 * loading, which waits too.
 * @returns
 * - `posts`: the posts loaded, `undefined` while the first ones load, `null` if they couldn't be loaded.
 * - `loadingMore`: whether more are being loaded.
 * - `error`: whether the last `loadMore` failed.
 * - `done`: whether there are no more to show.
 * - `loadMore`: draws more, once at a time.
 *
 * @example
 * const { posts, done, error, loadMore } = useForYouPosts(!filtering, useLoggedUsername());
 */
export function useForYouPosts(enabled: boolean, username: string | null | undefined) {
    const [posts, setPosts] = useState<PostRes[] | null>();
    const [loadingMore, setLoadingMore] = useState(false);
    const [error, setError] = useState(false);
    const [done, setDone] = useState(false);
    // Answers of an earlier feed (before logging in or out) are ignored
    const requestId = useRef(0);
    const loadingMoreRef = useRef(false);
    const waiting = !enabled || username === undefined;

    useEffect(() => {
        if (waiting) return;
        const id = ++requestId.current;
        setPosts(undefined);
        setLoadingMore(false);
        setError(false);
        setDone(false);
        API.getFeed({ limit: POSTS_DRAWN })
            .then(({ posts: drawn }) => {
                if (id !== requestId.current) return;
                setPosts(drawn);
                setDone(drawn.length < POSTS_DRAWN);
            })
            .catch((e) => {
                console.warn("Couldn't load the feed:", e);
                if (id === requestId.current) setPosts(null);
            });
        return () => { requestId.current++; };
    }, [waiting, username]);

    const loadMore = useCallback(async () => {
        if (waiting || !posts || done || loadingMoreRef.current) return;
        const id = requestId.current;
        loadingMoreRef.current = true;
        setLoadingMore(true);
        setError(false);
        try {
            const seen = posts.slice(-MAX_SEEN).map((post) => post.id);
            const { posts: drawn } = await API.getFeed({ seen, limit: POSTS_DRAWN });
            if (id !== requestId.current) return;
            // Posts already in the list are skipped, e.g. one shown before the last MAX_SEEN
            setPosts((prev) => {
                const loaded = new Set(prev?.map((post) => post.id));
                return [...prev ?? [], ...drawn.filter((post) => !loaded.has(post.id))];
            });
            setDone(drawn.length < POSTS_DRAWN);
        } catch (e) {
            console.warn("Couldn't load more of the feed:", e);
            if (id === requestId.current) setError(true);
        } finally {
            loadingMoreRef.current = false;
            if (id === requestId.current) setLoadingMore(false);
        }
    }, [waiting, posts, done]);

    return { posts, loadingMore, error, done, loadMore };
}
