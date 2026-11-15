import { useEffect, useState } from "react";

import { API, ApiError } from "@/lib/api/endpoints";
import { type PostRes } from "@/lib/api/types";
import { Format } from "@/lib/format";
import { genreLabel } from "@/lib/genres";

/**
 * A concert as its page shows it: a date of a post, with its venue and artist.
 */
export interface Concert {

    /**
     * Id of the date.
     */
    id: number;

    /**
     * Title of the post.
     */
    title: string;

    /**
     * Line above the title, e.g. `"Soldier Field - June 8"`.
     */
    subtitle: string;

    /**
     * Username of the artist, for their profile.
     */
    artistUsername: string;

    /**
     * Name of the artist.
     */
    artistName: string;

    /**
     * Biography of the artist as the backend gives it, `null` if they haven't written one.
     */
    artistBiography: string | null;

    /**
     * Display name of the genre of the post, or of the artist's first one.
     */
    genre: string;

    /**
     * When it starts, as an ISO date.
     */
    startTime: string;

    /**
     * When it ends, as an ISO date, `null` if it isn't known.
     */
    endTime: string | null;

    /**
     * Cheapest ticket, `null` if it isn't known.
     */
    minPrice: number | null;

    /**
     * Most expensive ticket, `null` if it isn't known.
     */
    maxPrice: number | null;

    /**
     * Name of the venue.
     */
    venueName: string;

    /**
     * City and country of the venue, to find it on Google Maps when there's no `location`. Empty if they aren't known.
     */
    venueAddress: string;

    /**
     * Coordinates of the venue, `null` for a custom venue: then there's no map.
     */
    location: { lat: number; lng: number } | null;

    /**
     * Where to buy the tickets, `null` if the date doesn't say.
     */
    ticketsUrl: string | null;

    /**
     * Picture of the post, `null` for none.
     */
    bannerUrl: string | null;

    /**
     * Description of the post, with its line breaks.
     */
    description: string;

    /**
     * Prices of each zone, e.g. `"Standing: 110$"`. Empty if they aren't known.
     */
    priceZones: string[];
}

// ---- Loading ----

/** The value of a request, `null` if it fails: the parts of a concert that can be missing. */
const orNull = <T>(request: Promise<T>) => request.catch(() => null);

/** The value of a request, `null` if what it asks for doesn't exist (404). Other failures are thrown. */
const orMissing = <T>(request: Promise<T>) => request.catch((e) => {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
});

/**
 * Loads a concert: its date and its post (at once, when the post is known), and then its artist.
 * The venue comes with the date.
 *
 * @param dateId id of the date.
 * @param postId id of its post, if known. Without it, or if it isn't the date's, the date's is loaded after it.
 * @returns the concert, `null` if the date or its post don't exist.
 * @throws {ApiError} when the date or the post can't be loaded for another reason.
 */
async function loadConcert(dateId: number, postId: number | null): Promise<Concert | null> {

    const [dateRes, postRes] = await Promise.all([
        orMissing(API.getDate(dateId)),
        postId ? orNull(API.getPost(postId)) : null,
    ]);
    const date = dateRes?.date;
    if (!date) return null;

    let post: PostRes | null = postRes?.post.id === date.post ? postRes.post : null;
    post ??= (await orMissing(API.getPost(date.post)))?.post ?? null;
    if (!post) return null;

    const owner = post.owner;
    const [artist, user] = await Promise.all([
        orNull(API.getArtist(owner)).then((res) => res?.artist ?? null),
        orNull(API.getUser(owner)).then((res) => res?.user ?? null),
    ]);

    const { name: venueName, location, meta } = date.venue;
    const genre = post.genre ?? artist?.genres[0];

    return {
        id: date.id,
        title: post.title,
        subtitle: `${venueName} - ${Format.day(date.startTime)}`,
        artistUsername: owner,
        artistName: user?.name ?? owner,
        artistBiography: artist?.biography ?? null,
        genre: genre ? genreLabel(genre) : "Live Music",
        startTime: date.startTime,
        endTime: date.endTime,
        minPrice: date.minPrice,
        maxPrice: date.maxPrice,
        venueName,
        venueAddress: [meta?.city, meta?.country].filter(Boolean).join(", "),
        location,
        ticketsUrl: date.ticketsUrl,
        bannerUrl: post.bannerUrl,
        description: post.description?.trim() || "No additional description provided for this show.",
        priceZones: [],
    };
}

// ---- Hook ----

/**
 * What `useConcert` gives: the concert, `"missing"` if there's no such date (or post), or
 * `"error"` if it couldn't be loaded.
 */
export type ConcertState = Concert | "missing" | "error";

/**
 * Loaded concert, with the ids it was loaded for.
 */
interface LoadedConcert {

    /**
     * Ids it was loaded for, so a change of URL goes back to loading.
     */
    key: string;

    /**
     * The concert, or why there isn't one.
     */
    concert: ConcertState;
}

/**
 * Hook that loads the concert of a date.
 *
 * @param dateId id of the date, from the URL. Not a positive integer is `"missing"`, without asking.
 * @param postId id of its post, from the URL's `?postId=`, `null` without it.
 * @returns
 * - `concert`: the concert, `"missing"` or `"error"` (see `ConcertState`), `undefined` while loading.
 * - `retry`: loads it again, e.g. after an `"error"`.
 *
 * @example
 * const { concert, retry } = useConcert(Number(id), postId);
 */
export function useConcert(dateId: number, postId: number | null) {

    const valid = Number.isInteger(dateId) && dateId > 0;
    const [attempt, setAttempt] = useState(0);
    const key = `${dateId}/${postId}/${attempt}`;
    const [loaded, setLoaded] = useState<LoadedConcert>();

    useEffect(() => {
        if (!valid) return;
        let current = true;
        loadConcert(dateId, postId)
            .then((concert): ConcertState => concert ?? "missing")
            .catch((e): ConcertState => {
                console.warn(`Couldn't load the concert ${dateId}:`, e);
                return "error";
            })
            .then((concert) => { if (current) setLoaded({ key, concert }); });
        return () => { current = false; };
    }, [valid, dateId, postId, key]);

    const concert: ConcertState | undefined = !valid ? "missing" : loaded?.key === key ? loaded.concert : undefined;
    return { concert, retry: () => setAttempt((n) => n + 1) };
}
