import { useEffect, useRef, useState } from "react";
import { errorMessage } from "../../../../../lib/errors";
import { Place, saveVenue, searchPlaces } from "../../../../../lib/venues";
import type { DraftVenue } from "../_utils/draft";

/** Wait after the last key before searching, so typing doesn't search on every letter. */
const DEBOUNCE_MS = 300;

/**
 * Search of venues for a field: places matching what's typed, and saving the one picked.
 *
 * @returns
 * - `places`: results of the last search.
 * - `searching`: while a search is on its way.
 * - `error`: why the last search or save failed, empty if they didn't.
 * - `search`: looks up a text, a moment after the last call.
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
    // Only the last search counts: older answers that arrive late are ignored
    const lastSearch = useRef(0);

    useEffect(() => () => clearTimeout(timer.current), []);

    function search(text: string) {
        clearTimeout(timer.current);
        const id = ++lastSearch.current;
        const query = text.trim();
        setError("");
        setSearching(!!query);
        if (!query) {
            setPlaces([]);
            return;
        }
        timer.current = setTimeout(async () => {
            try {
                const found = await searchPlaces(query);
                if (id === lastSearch.current) setPlaces(found);
            } catch (e) {
                if (id === lastSearch.current) setError(errorMessage(e));
            } finally {
                if (id === lastSearch.current) setSearching(false);
            }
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
