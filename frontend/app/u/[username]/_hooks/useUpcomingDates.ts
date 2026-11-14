import { useEffect, useState } from "react";

import { API } from "@/lib/api/endpoints";
import { type DateRes, type PostRes } from "@/lib/api/types";

/** Posts whose dates are looked at, the latest ones. */
const POSTS_CHECKED = 5;

/** Dates returned, the soonest ones. */
const DATES_SHOWN = 3;

/**
 * Hook that loads the next dates of an artist, taken from their latest posts, each with its venue.
 *
 * @param posts the artist's posts, from `useArtistPosts`. Nothing is loaded until they are.
 * @returns `dates`: the soonest upcoming ones, `undefined` while loading.
 *
 * @example
 * const { dates } = useUpcomingDates(posts);
 */
export function useUpcomingDates(posts: PostRes[] | undefined) {
    const [dates, setDates] = useState<DateRes[]>();

    useEffect(() => {
        if (!posts) return;
        let current = true;

        (async () => {
            const loaded = await Promise.all(posts.slice(0, POSTS_CHECKED).map(post =>
                API.listPostDates(post.id, { limit: 10 })
                    .then(result => result.dates)
                    .catch(error => {
                        console.warn(`Couldn't load the dates of post ${post.id}:`, error);
                        return [];
                    })
            ));
            if (!current) return;

            const upcoming = loaded.flat()
                .filter(date => new Date(date.startTime).getTime() >= Date.now())
                .sort((a, b) => a.startTime.localeCompare(b.startTime))
                .slice(0, DATES_SHOWN);
            setDates(upcoming);
        })();

        return () => { current = false; };
    }, [posts]);

    return { dates };
}
