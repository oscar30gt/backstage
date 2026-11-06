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
 * Loads the artists followed by a user, one page at a time.
 */
export function useFollowing(username: string | undefined, isOwn: boolean | undefined) {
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
        if (!username || isOwn === undefined) return;

        const id = ++requestId.current;
        const load = isOwn
            ? API.listMyFollowing()
            : API.listFollowing(username);
        load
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
    }, [isOwn, username]);

    const loadMore = useCallback(async () => {
        if (state.loading || loadingMoreRef.current || !state.nextCursor || !username || isOwn === undefined) return;

        loadingMoreRef.current = true;
        setState(prev => ({ ...prev, loadingMore: true, error: null }));
        try {
            const page = isOwn
                ? await API.listMyFollowing({ after: state.nextCursor })
                : await API.listFollowing(username, { after: state.nextCursor });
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
    }, [isOwn, state.loading, state.nextCursor, username]);

    return { ...state, loadMore };
}
