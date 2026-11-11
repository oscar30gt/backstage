import { useEffect, useState } from "react";

import { API } from "@/lib/api/endpoints";
import { type DateRes } from "@/lib/api/types";
import { Format } from "@/lib/format";

/**
 * A concert as its page shows it: a date of a post, with its venue and artist.
 */
export interface Concert {

    /**
     * Id of the date.
     */
    id: number;

    /**
     * Whether it's the demo concert, shown when the date can't be loaded: going to it or rating
     * it changes nothing on the backend.
     */
    demo: boolean;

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
     * Genre of the post, or the artist's first one.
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
     * Address of the venue, to find it on the map when there's no `location`.
     */
    venueAddress: string;

    /**
     * Coordinates of the venue, `null` if they aren't known.
     */
    location: { lat: number; lng: number } | null;

    /**
     * Where to buy the tickets.
     */
    ticketsUrl: string;

    /**
     * Picture of the post, `null` for none.
     */
    bannerUrl: string | null;

    /**
     * Paragraphs of the post's description.
     */
    description: string[];

    /**
     * Prices of each zone, e.g. `"Standing: 110$"`. Empty if they aren't known.
     */
    priceZones: string[];
}

// ---- Mock data ----

/** Shown when the concert doesn't exist, or can't be loaded. */
const MOCK_CONCERT: Concert = {
    id: 1,
    demo: true,
    title: "Saint Pablo Tour",
    subtitle: "Chicago, Il - June 8",
    artistUsername: "kanyewest",
    artistName: "Kanye West",
    artistBiography: "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Fusce non mauris ante. Mauris ultrices arcu sit amet aliquet sodales. Aenean luctus lacinia urna tempor pharetra. Praesent id mi vitae purus vulputate dignissim id et lacus. Maecenas et est sem. In in lorem et sapien elementum eleifend sed nec mi.",
    genre: "Hip-Hop/Rap",
    startTime: "2027-06-08T20:00:00Z",
    endTime: "2027-06-08T22:00:00Z",
    minPrice: 45,
    maxPrice: 140,
    venueName: "Soldier Field",
    venueAddress: "1410 Special Olympics Dr, Chicago, IL 60605, USA",
    location: { lat: 41.8623, lng: -87.6167 },
    ticketsUrl: "https://www.ticketmaster.com",
    bannerUrl: null,
    description: [
        "<Show Description> Lorem ipsum dolor sit amet, consectetur adipiscing elit. Fusce non mauris ante. Mauris ultrices arcu sit amet aliquet sodales. Aenean luctus lacinia urna tempor pharetra. Praesent id mi vitae purus vulputate dignissim id et lacus. Maecenas et est sem. In in lorem et sapien elementum eleifend sed nec mi.",
        "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Fusce non mauris ante. Mauris ultrices arcu sit amet aliquet sodales.",
    ],
    priceZones: [
        "Seated (Zone 1): 140$",
        "Seated (Zone 2): 110$",
        "Seated (Zone 3): 80$",
        "Seated (Zone 4): 45$",
        "Standing: 110$",
    ],
};

// ---- Loading ----

/** Where to buy the tickets when the date doesn't say. */
const DEFAULT_TICKETS_URL = "https://www.ticketmaster.com";

/** The value of a request, `null` if it fails: the parts of a concert that can be missing. */
const orNull = <T>(request: Promise<T>) => request.catch(() => null);

/**
 * Loads a concert: its date, its post, and then its venue and artist.
 *
 * @param dateId id of the date.
 * @param postId id of its post, if known. Without it, the date's is used.
 * @returns the concert, `null` if the date can't be found.
 */
async function loadConcert(dateId: number, postId: number | null): Promise<Concert | null> {

    let date: DateRes | null = (await orNull(API.getDate(dateId)))?.date ?? null;
    const postIdToTry = postId ?? date?.post ?? dateId;
    const post = (await orNull(API.getPost(postIdToTry)))?.post ?? null;

    // Without the date itself, one of its post's
    if (!date) {
        const { dates } = await API.listPostDates(postIdToTry, { limit: 50 });
        date = dates.find((other) => other.id === dateId) ?? dates[0] ?? null;
    }
    if (!date) return null;

    const owner = post?.owner ?? "";
    const [venue, artist, user] = await Promise.all([
        date.venue ? orNull(API.getVenue(date.venue)).then((res) => res?.venue ?? null) : null,
        owner ? orNull(API.getArtist(owner)).then((res) => res?.artist ?? null) : null,
        owner ? orNull(API.getUser(owner)).then((res) => res?.user ?? null) : null,
    ]);

    const venueName = venue?.name ?? "Venue TBA";
    return {
        id: date.id,
        demo: false,
        title: post?.title ?? "Live Concert",
        subtitle: `${venueName} - ${Format.day(date.startTime)}`,
        artistUsername: owner || "artist",
        artistName: user?.name ?? (owner || "Artist"),
        artistBiography: artist?.biography ?? null,
        genre: post?.genre ?? artist?.genres[0] ?? "Live Music",
        startTime: date.startTime,
        endTime: date.endTime,
        minPrice: date.minPrice,
        maxPrice: date.maxPrice,
        venueName,
        venueAddress: venueName,
        location: venue?.location ?? null,
        ticketsUrl: date.ticketsUrl ?? DEFAULT_TICKETS_URL,
        bannerUrl: post?.bannerUrl ?? null,
        description: post?.description
            ? post.description.split("\n").filter(Boolean)
            : ["No additional description provided for this show."],
        priceZones: [],
    };
}

// ---- Hook ----

/**
 * Loaded concert, with the ids it was loaded for.
 */
interface LoadedConcert {

    /**
     * Ids it was loaded for, so a change of URL goes back to loading.
     */
    key: string;

    /**
     * The concert.
     */
    concert: Concert;
}

/**
 * Hook that loads the concert of a date. A demo concert stands in when it doesn't exist or can't be loaded.
 *
 * @param dateId id of the date, from the URL. Not a number shows the demo concert.
 * @param postId id of its post, from the URL's `?postId=`, `null` without it.
 * @returns the concert, `undefined` while loading.
 *
 * @example
 * const concert = useConcert(Number(id), postId);
 */
export function useConcert(dateId: number, postId: number | null): Concert | undefined {

    const valid = !!dateId && !Number.isNaN(dateId);
    const key = `${dateId}/${postId}`;
    const [loaded, setLoaded] = useState<LoadedConcert>();

    // The demo concert too: what it shows depends on the device's time zone and the current
    // time, which the server doesn't know
    useEffect(() => {
        let current = true;
        (valid ? loadConcert(dateId, postId) : Promise.resolve(null))
            .catch(() => null)
            .then((concert) => { if (current) setLoaded({ key, concert: concert ?? MOCK_CONCERT }); });
        return () => { current = false; };
    }, [valid, dateId, postId, key]);

    return loaded?.key === key ? loaded.concert : undefined;
}
