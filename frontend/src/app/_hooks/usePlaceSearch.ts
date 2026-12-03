import { useEffect, useRef, useState } from "react";

import { errorMessage } from "@/lib/errors";
import { findPlaces, type GeoPoint } from "@/lib/geo";

/** Wait after the last key before searching, so typing doesn't search on every letter. */
const DEBOUNCE_MS = 300;

/** Shortest text searched: shorter ones match too many places to be useful. */
const MIN_CHARS = 3;

/**
 * Hook that searches places (cities, streets, postal codes...) for a field (see `findPlaces`).
 *
 * @returns
 * - `places`: places the last text searched may be. Empty until they're known, so an older text's can't be picked.
 * - `searching`: while a search is on its way.
 * - `error`: why the last search failed, empty if it didn't.
 * - `search`: looks up a text, a moment after the last call. Texts under `MIN_CHARS` aren't searched.
 *
 * @example
 * const search = usePlaceSearch();
 * <Combobox options={search.places.map(...)} onSearch={search.search} loading={search.searching} />
 */
export function usePlaceSearch() {
    const [places, setPlaces] = useState<GeoPoint[]>([]);
    const [searching, setSearching] = useState(false);
    const [error, setError] = useState("");
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    // Only the last search counts: a new one cancels the one on its way
    const request = useRef<AbortController>(undefined);

    /** Stops the search waiting to start, and the one on its way. */
    function cancel() {
        clearTimeout(timer.current);
        request.current?.abort();
    }

    useEffect(() => cancel, []);

    function search(text: string) {
        cancel();
        const query = text.trim();
        setError("");
        setPlaces([]);
        setSearching(query.length >= MIN_CHARS);
        if (query.length < MIN_CHARS) return;

        timer.current = setTimeout(async () => {
            const controller = new AbortController();
            request.current = controller;
            try {
                const places = await findPlaces(query, controller.signal);
                // The answer may be known already, which can't be cancelled
                if (controller.signal.aborted) return;
                setPlaces(places);
            } catch (e) {
                if (controller.signal.aborted) return;
                setError(errorMessage(e));
            }
            setSearching(false);
        }, DEBOUNCE_MS);
    }

    return { places, searching, error, search };
}
