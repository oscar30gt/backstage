import { type ListPostsQuery } from "@/lib/api/types";
import { type GeoPoint, toCoordinates } from "@/lib/geocoding";

import { DEFAULT_DISTANCE_KM } from "./distance";

/** Highest price that can be picked, in euros: at the end of the slider, it means any price. */
export const MAX_PRICE = 500;

/**
 * What the feed is filtered by: its posts have to match all of them, and their dates (place,
 * days and price) have to be met by the same date.
 */
export interface FeedFilters {

    /**
     * Usernames of the artists whose posts, or the posts mentioning them, are shown. Empty for any.
     */
    artists: string[];

    /**
     * Genres whose posts are shown, see `GENRES`. Empty for any.
     */
    genres: string[];

    /**
     * Highest age rating of the posts shown, one of `MAX_AGE_RATING_OPTIONS`. Posts without a
     * rating are always shown. `null` for any.
     */
    maxAgeRating: number | null;

    /**
     * Where a date has to be, `null` for anywhere.
     */
    place: GeoPoint | null;

    /**
     * How far from `place` it can be, in km.
     */
    distanceKm: number;

    /**
     * Day a date has to be on (`YYYY-MM-DD`), or the first one of the range. Empty for any.
     */
    dateFrom: string;

    /**
     * With `range`, the last day of the range (`YYYY-MM-DD`). Empty for no end.
     */
    dateUntil: string;

    /**
     * Whether the dates are a range (`dateFrom` to `dateUntil`), or only `dateFrom`.
     */
    range: boolean;

    /**
     * Lowest and highest price a ticket of a date can cost, in euros. `[0, MAX_PRICE]` for any.
     */
    price: [number, number];
}

/** No filter: every post. */
export const EMPTY_FILTERS: FeedFilters = {
    artists: [],
    genres: [],
    maxAgeRating: null,
    place: null,
    distanceKm: DEFAULT_DISTANCE_KM,
    dateFrom: "",
    dateUntil: "",
    range: false,
    price: [0, MAX_PRICE],
};

/**
 * Whether any of them filters the feed.
 */
export function isFiltering(filters: FeedFilters) {
    return filters.artists.length > 0 || filters.genres.length > 0 || filters.maxAgeRating !== null
        || filters.place !== null || filters.dateFrom !== ""
        || filters.price[0] > 0 || filters.price[1] < MAX_PRICE;
}

/**
 * The query of `API.listPosts` that lists the posts matching them.
 */
export function toPostsQuery(filters: FeedFilters): ListPostsQuery {
    const { artists, genres, maxAgeRating, place, distanceKm, dateFrom, dateUntil, range, price: [minPrice, maxPrice] } = filters;
    const until = range ? dateUntil : dateFrom;
    return {
        ...artists.length > 0 && { artists },
        ...genres.length > 0 && { genres },
        ...maxAgeRating !== null && { max_age_rating: maxAgeRating },
        ...place && { location: toCoordinates(place), max_distance: distanceKm * 1000 },
        ...dateFrom && { starts_after: dateFrom },
        ...until && { starts_before: until },
        ...minPrice > 0 && { min_price: minPrice },
        ...maxPrice < MAX_PRICE && { max_price: maxPrice },
    };
}

// ---- Kept for the tab ----

/** Key of the filters in `sessionStorage`. */
const STORAGE_KEY = "backstage-feed-filters";

/**
 * The filters applied last in this tab, so they're still there after visiting a concert.
 * `EMPTY_FILTERS` when there are none, or storage isn't available.
 */
export function loadFilters(): FeedFilters {
    try {
        const saved = sessionStorage.getItem(STORAGE_KEY);
        if (!saved) return EMPTY_FILTERS;
        // Missing fields (e.g. saved by an older version) take their empty value
        return { ...EMPTY_FILTERS, ...JSON.parse(saved) as Partial<FeedFilters> };
    } catch {
        return EMPTY_FILTERS;
    }
}

/**
 * Keeps the filters for this tab, skipped if storage isn't available.
 */
export function saveFilters(filters: FeedFilters) {
    try {
        if (isFiltering(filters)) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(filters));
        else sessionStorage.removeItem(STORAGE_KEY);
    } catch {
        // Not kept, they only last until the page is left
    }
}
