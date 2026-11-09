import { useCallback, useEffect, useRef, useState } from "react";

/**
 * A page of a list, as `usePagedList` asks for it.
 */
export interface ListPage<T, C> {

    /**
     * Items of the page, in order.
     */
    items: T[];

    /**
     * Cursor of the next page, `null` on the last one.
     */
    nextCursor: C | null;
}

/**
 * State of a list loaded by `usePagedList`.
 */
export interface PagedList<T, C> {

    /**
     * Items loaded so far, in order.
     */
    items: T[];

    /**
     * Cursor of the next page, `null` once everything is loaded.
     */
    nextCursor: C | null;

    /**
     * Whether the first page is loading.
     */
    loading: boolean;

    /**
     * Whether a later page is loading.
     */
    loadingMore: boolean;

    /**
     * Why the last page couldn't be loaded, `null` if it could.
     */
    error: Error | null;
}

/**
 * Hook that loads a list one page at a time with cursors, e.g. the artists a user follows. The first
 * page loads on its own; `loadMore` adds the next one, once at a time.
 *
 * @param key identifies the list: when it changes, the list loads again from the start. `null`
 * waits without loading, e.g. while it isn't known yet which list it is.
 * @param fetchPage loads the page after `after`, or the first one without it.
 * @param errorText message of the error when the failure isn't an `Error`.
 *
 * @example
 * const { items, loadMore } = usePagedList(username, async (after) => {
 *     const page = await API.listFollowing(username, { after });
 *     return { items: page.following, nextCursor: page.nextCursor };
 * }, "Couldn't load following");
 */
export function usePagedList<T, C>(key: string | null, fetchPage: (after?: C) => Promise<ListPage<T, C>>, errorText: string) {
    const [state, setState] = useState<PagedList<T, C>>({
        items: [],
        nextCursor: null,
        loading: true,
        loadingMore: false,
        error: null,
    });
    const requestId = useRef(0);
    const loadingMoreRef = useRef(false);

    // The latest one, so a new function every render doesn't load the list again.
    // Updated before the effect below runs
    const fetchRef = useRef(fetchPage);
    useEffect(() => { fetchRef.current = fetchPage; });

    const toError = useCallback((error: unknown) => error instanceof Error ? error : new Error(errorText), [errorText]);

    useEffect(() => {
        if (key === null) return;

        const id = ++requestId.current;
        fetchRef.current()
            .then((page) => {
                if (id !== requestId.current) return;
                setState({ items: page.items, nextCursor: page.nextCursor, loading: false, loadingMore: false, error: null });
            })
            .catch((error) => {
                if (id !== requestId.current) return;
                setState((prev) => ({ ...prev, loading: false, error: toError(error) }));
            });

        return () => { requestId.current++; };
    }, [key, toError]);

    const loadMore = useCallback(async () => {
        if (state.loading || loadingMoreRef.current || !state.nextCursor || key === null) return;

        loadingMoreRef.current = true;
        setState((prev) => ({ ...prev, loadingMore: true, error: null }));
        try {
            const page = await fetchRef.current(state.nextCursor);
            setState((prev) => ({
                ...prev,
                items: [...prev.items, ...page.items],
                nextCursor: page.nextCursor,
                loadingMore: false,
            }));
        } catch (error) {
            setState((prev) => ({ ...prev, loadingMore: false, error: toError(error) }));
        } finally {
            loadingMoreRef.current = false;
        }
    }, [key, state.loading, state.nextCursor, toError]);

    return { ...state, loadMore };
}
