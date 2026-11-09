import { useEffect, useRef, useState } from "react";

import { errorMessage } from "@/lib/errors";
import { type Place, saveVenue, searchPlaces } from "@/lib/venues";

import { type DraftVenue } from "../_utils/draft";

/** Wait after the last key before searching, so typing doesn't search on every letter. */
const DEBOUNCE_MS = 300;

/** Shortest text searched: shorter ones match too many places to be useful. */
const MIN_CHARS = 3;

/**
 * Hook that searches venues for a field: places matching what's typed, and saving the one picked.
 *
 * @returns
 * - `places`: results of the last search.
 * - `searching`: while a search is on its way.
 * - `error`: why the last search or save failed, empty if they didn't.
 * - `search`: looks up a text, a moment after the last call. Texts under `MIN_CHARS` aren't searched.
 * - `pick`: saves the place with that id as a venue, `null` if it couldn't be.
 *
 * @example
 * const venues = useVenueSearch();
 * <Combobox options={...venues.places} onSearch={venues.search} loading={venues.searching} />
 */
export function useVenueSearch() {
    const [places, setPlaces] = useState<Place[]>([]);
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
        if (query.length < MIN_CHARS) {
            setPlaces([]);
            setSearching(false);
            return;
        }

        setSearching(true);
        timer.current = setTimeout(async () => {
            const controller = new AbortController();
            request.current = controller;
            try {
                setPlaces(await searchPlaces(query, controller.signal));
            } catch (e) {
                if (controller.signal.aborted) return;
                setError(errorMessage(e));
            }
            setSearching(false);
        }, DEBOUNCE_MS);
    }

    async function pick(id: number): Promise<DraftVenue | null> {
        const place = places.find((place) => place.id === id);
        if (!place) return null;
        setError("");
        try {
            const venue = await saveVenue(place);
            return { id: venue.id, name: venue.name, city: place.city };
        } catch (e) {
            setError(errorMessage(e));
            return null;
        }
    }

    return { places, searching, error, search, pick };
}
