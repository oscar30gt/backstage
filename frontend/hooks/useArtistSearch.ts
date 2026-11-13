import { useEffect, useRef, useState } from "react";

import { API } from "@/lib/api/endpoints";
import { errorMessage } from "@/lib/errors";

/** Wait after the last key before searching, so typing doesn't search on every letter. */
const DEBOUNCE_MS = 300;

/** Artists given by a search. */
const RESULTS = 10;

/**
 * Hook that searches artists by username or name for a field, e.g. to mention them in a post.
 *
 * @returns
 * - `usernames`: usernames found by the last search.
 * - `searching`: while a search is on its way.
 * - `error`: why the last search failed, empty if it didn't.
 * - `search`: looks up a text, a moment after the last call. An empty one clears the results.
 *
 * @example
 * const artists = useArtistSearch();
 * <Combobox options={artists.usernames.map(...)} onSearch={artists.search} loading={artists.searching} />
 */
export function useArtistSearch() {
    const [usernames, setUsernames] = useState<string[]>([]);
    const [searching, setSearching] = useState(false);
    const [error, setError] = useState("");
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    // Only the last search counts: the answer of an older one is ignored
    const lastSearch = useRef(0);

    useEffect(() => () => clearTimeout(timer.current), []);

    function search(text: string) {
        clearTimeout(timer.current);
        const id = ++lastSearch.current;
        const query = text.trim();
        setError("");
        if (!query) {
            setUsernames([]);
            setSearching(false);
            return;
        }

        setSearching(true);
        timer.current = setTimeout(async () => {
            try {
                const { artists } = await API.listArtists({ q: query, limit: RESULTS });
                if (id === lastSearch.current) setUsernames(artists.map((artist) => artist.username));
            } catch (e) {
                if (id === lastSearch.current) setError(errorMessage(e));
            }
            if (id === lastSearch.current) setSearching(false);
        }, DEBOUNCE_MS);
    }

    return { usernames, searching, error, search };
}
