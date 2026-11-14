import { useEffect, useState } from "react";

import { API } from "@/lib/api/endpoints";
import { type DateRes } from "@/lib/api/types";

/** Most dates a post has, so one page brings them all. */
const MAX_DATES = 100;

/**
 * Dates of a post, each with its venue.
 */
export interface PostDates {

    /**
     * Its dates by start time, `undefined` while loading, `null` if they couldn't be loaded.
     */
    dates: DateRes[] | null | undefined;
}

/**
 * Hook that loads the dates of a post in one request.
 *
 * @example
 * const { dates } = usePostDates(postId);
 */
export function usePostDates(postId: number): PostDates {

    const [dates, setDates] = useState<DateRes[] | null>();

    useEffect(() => {
        let current = true;

        (async () => {
            const loaded: DateRes[] | null = await API.listPostDates(postId, { limit: MAX_DATES })
                .then((result) => result.dates)
                .catch(() => null);
            if (current) setDates(loaded);
        })();

        return () => { current = false; };
    }, [postId]);

    return { dates };
}
