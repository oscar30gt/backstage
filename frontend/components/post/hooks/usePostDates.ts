import { useEffect, useState } from "react";

import { API } from "@/lib/api/endpoints";
import { type DateRes } from "@/lib/api/types";

/** Most dates a post has, so one page brings them all. */
const MAX_DATES = 100;

/**
 * Dates of a post, and the names of their venues.
 */
export interface PostDates {

    /**
     * Its dates by start time, `undefined` while loading, `null` if they couldn't be loaded.
     */
    dates: DateRes[] | null | undefined;

    /**
     * Names of their venues by id, filled in once they're loaded.
     */
    venues: Record<number, string>;
}

/**
 * Hook that loads the dates of a post in one request, then their venues (each one once).
 *
 * @example
 * const { dates, venues } = usePostDates(postId);
 */
export function usePostDates(postId: number): PostDates {

    const [dates, setDates] = useState<DateRes[] | null>();
    const [venues, setVenues] = useState<Record<number, string>>({});

    useEffect(() => {
        let current = true;

        (async () => {
            const loaded: DateRes[] | null = await API.listPostDates(postId, { limit: MAX_DATES })
                .then((result) => result.dates)
                .catch(() => null);
            if (!current) return;
            setDates(loaded);
            if (!loaded) return;

            const venueIds = [...new Set(loaded.map((date) => date.venue).filter((venue) => venue !== null))];
            const results = await Promise.all(venueIds.map((id) => API.getVenue(id).catch(() => null)));
            if (!current) return;
            setVenues(Object.fromEntries(results
                .filter((result) => result !== null)
                .map(({ venue }) => [venue.id, venue.name])));
        })();

        return () => { current = false; };
    }, [postId]);

    return { dates, venues };
}
