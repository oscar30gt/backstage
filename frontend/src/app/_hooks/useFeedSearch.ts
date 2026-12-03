import { useEffect, useState } from "react";

import { usePostCache } from "@/contexts/post-cache-context";
import { usePagedList } from "@/hooks/usePagedList";
import { API } from "@/lib/api/endpoints";
import { type SearchResult } from "@/lib/api/types";
import { findPlace, type GeoPoint, toCoordinates } from "@/lib/geo";

import { DEFAULT_DISTANCE_KM } from "../_utils/distance";

/** Wait after the last key before searching, so typing doesn't search on every letter. */
const DEBOUNCE_MS = 300;

/** Shortest text looked up as a place: shorter ones match too many places to be useful. */
const MIN_PLACE_CHARS = 3;

/** Results per page. */
const PAGE_SIZE = 20;

/**
 * Hook that searches users, artists, posts and dates for the feed's search, a moment after the
 * text stops changing (see `API.search`). The text is also looked up as a place (a city, a
 * street, a postal code...), and the upcoming dates up to `DEFAULT_DISTANCE_KM` away from it are found too.
 *
 * @param text what's typed.
 * @returns
 * - `query`: the text searched, trimmed, once it stops changing. Empty while there's none.
 * - `place`: the place the text is, `null` if it's none, `undefined` while it's being looked up.
 * - the state of the results, and `loadMore` for the next page (see `usePagedList`).
 *
 * @example
 * const search = useFeedSearch(text);
 * search.items.map((result) => <SearchResultRow result={result} />)
 */
export function useFeedSearch(text: string) {

    const postCache = usePostCache();
    const [query, setQuery] = useState("");
    // The place of `query`, once looked up
    const [found, setFound] = useState<{ query: string; place: GeoPoint | null }>({ query: "", place: null });

    // Searched a moment after the last key
    useEffect(() => {
        const trimmed = text.trim();
        const timer = setTimeout(() => setQuery(trimmed), trimmed ? DEBOUNCE_MS : 0);
        return () => clearTimeout(timer);
    }, [text]);

    // A newer text cancels the place being looked up
    useEffect(() => {
        if (query.length < MIN_PLACE_CHARS) return;
        const controller = new AbortController();
        findPlace(query, controller.signal)
            .then((place) => setFound({ query, place }))
            .catch((error) => {
                if (controller.signal.aborted) return;
                // Without a place, the rest is still searched
                console.warn("Couldn't look up the place:", error);
                setFound({ query, place: null });
            });
        return () => controller.abort();
    }, [query]);

    const place = query.length < MIN_PLACE_CHARS ? null : found.query === query ? found.place : undefined;

    // Searched once the place is known: a new key starts again from the first page
    const key = query && place !== undefined ? JSON.stringify([query, place && toCoordinates(place)]) : null;
    const list = usePagedList<SearchResult, number>(key, async (after) => {
        const page = await API.search({
            q: query,
            ...place && { location: toCoordinates(place), max_distance: DEFAULT_DISTANCE_KM * 1000 },
            limit: PAGE_SIZE,
            after,
        });
        // Their dates in the results show their titles without asking for them again
        for (const result of page.results) if (result.type === "post") postCache.store(result.post);
        return { items: page.results, nextCursor: page.nextCursor };
    }, "Couldn't search");

    return { query, place, ...list, loading: list.loading || (query !== "" && key === null) };
}
