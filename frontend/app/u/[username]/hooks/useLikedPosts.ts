import { useCallback, useEffect, useRef, useState } from "react";
import { API } from "../../../../lib/api/endpoints";
import type { PostRes } from "../../../../lib/api/types";

interface LikedPostsState {
    posts: PostRes[];
    nextCursor: number | null;
    loading: boolean;
    loadingMore: boolean;
    error: Error | null;
}

export function useLikedPosts(username: string | undefined, isOwn: boolean | undefined) {
    const [state, setState] = useState<LikedPostsState>({
        posts: [],
        nextCursor: null,
        loading: true,
        loadingMore: false,
        error: null,
    });
    const loadingMoreRef = useRef(false);
    const requestId = useRef(0);

    useEffect(() => {
        if (!username || isOwn === undefined) return;

        const id = ++requestId.current;
        const load = isOwn
            ? API.listMyLikedPosts()
            : API.listLikedPosts(username);
        load
            .then(page => {
                if (id !== requestId.current) return;
                setState({
                    posts: page.posts,
                    nextCursor: page.nextCursor,
                    loading: false,
                    loadingMore: false,
                    error: null,
                });
            })
            .catch(error => {
                if (id !== requestId.current) return;
                setState(prev => ({
                    ...prev,
                    loading: false,
                    error: error instanceof Error ? error : new Error("Couldn't load liked posts"),
                }));
            });

        return () => { requestId.current++; };
    }, [isOwn, username]);

    const loadMore = useCallback(async () => {
        if (state.loading || loadingMoreRef.current || !state.nextCursor || !username || isOwn === undefined) return;

        loadingMoreRef.current = true;
        setState(prev => ({ ...prev, loadingMore: true, error: null }));
        try {
            const page = isOwn
                ? await API.listMyLikedPosts({ after: state.nextCursor })
                : await API.listLikedPosts(username, { after: state.nextCursor });
            setState(prev => ({
                ...prev,
                posts: [...prev.posts, ...page.posts],
                nextCursor: page.nextCursor,
                loadingMore: false,
            }));
        } catch (error) {
            setState(prev => ({
                ...prev,
                loadingMore: false,
                error: error instanceof Error ? error : new Error("Couldn't load liked posts"),
            }));
        } finally {
            loadingMoreRef.current = false;
        }
    }, [isOwn, state.loading, state.nextCursor, username]);

    return { ...state, loadMore };
}
