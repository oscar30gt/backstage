import { useCallback, useEffect, useRef, useState } from "react";
import { API } from "../../../../lib/api/endpoints";
import type { UserRes } from "../../../../lib/api/types";

interface FollowingState {
    artists: UserRes[];
    nextCursor: string | null;
    loading: boolean;
    loadingMore: boolean;
    error: Error | null;
}

/**
 * Loads the artists followed by the logged-in user, one page at a time.
 */
export function useFollowing(enabled = true) {
    const [state, setState] = useState<FollowingState>({
        artists: [],
        nextCursor: null,
        loading: true,
        loadingMore: false,
        error: null,
    });
    const requestId = useRef(0);
    const loadingMoreRef = useRef(false);

    useEffect(() => {
        if (!enabled) {
            setState(prev => ({ ...prev, loading: false }));
            return;
        }

        const id = ++requestId.current;
        API.listMyFollowing()
            .then(page => {
                if (id !== requestId.current) return;
                setState({
                    artists: page.following,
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
                    error: error instanceof Error ? error : new Error("Couldn't load following"),
                }));
            });

        return () => { requestId.current++; };
    }, [enabled]);

    const loadMore = useCallback(async () => {
        if (state.loading || loadingMoreRef.current || !state.nextCursor) return;

        loadingMoreRef.current = true;
        setState(prev => ({ ...prev, loadingMore: true, error: null }));
        try {
            const page = await API.listMyFollowing({ after: state.nextCursor });
            setState(prev => ({
                ...prev,
                artists: [...prev.artists, ...page.following],
                nextCursor: page.nextCursor,
                loadingMore: false,
            }));
        } catch (error) {
            setState(prev => ({
                ...prev,
                loadingMore: false,
                error: error instanceof Error ? error : new Error("Couldn't load following"),
            }));
        } finally {
            loadingMoreRef.current = false;
        }
    }, [state.loading, state.nextCursor]);

    return { ...state, loadMore };
}
