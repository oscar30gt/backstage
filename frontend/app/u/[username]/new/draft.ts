// The post being written: its types, the options offered, checks and how it's sent.

import type { CreatePostDateBody } from "../../../../lib/api/types";
import { GENRES } from "../../../login/flow";

// ---- Types ----

/** What the first step asks for. */
export type PostDetails = {

    /** Picture of the post: a local `blob:` URL from the picker. Required. */
    imageUrl: string;

    title: string;

    /** `value` of a `GENRE_OPTIONS` option, or `null`. */
    genre: string | null;

    /** `value` of an `AGE_RATING_OPTIONS` option, or `null`. */
    ageRating: string | null;

    description: string;
};

/** Venue of a date, picked from the search. */
export type DraftVenue = {
    id: number;
    name: string;

    /** City it's in, when the search knows it. */
    city: string | null;
};

/** A date being written. Every field is kept as typed, it's checked and converted when sent. */
export type DateDraft = {

    /** Tells the dates apart in lists. */
    key: string;

    /** `YYYY-MM-DD`. */
    date: string;

    venue: DraftVenue | null;

    /** `HH:MM`. */
    startTime: string;

    /** `HH:MM`, or empty. */
    endTime: string;

    minPrice: string;
    maxPrice: string;
    ticketsUrl: string;
};

/** Dates of the post: the single one, or the tour's, depending on `mode`. Both are kept while switching. */
export type PostDates = {
    mode: "single" | "tour";
    single: DateDraft;
    tour: DateDraft[];
};


// ---- Options ----

export const GENRE_OPTIONS = GENRES.map(name => ({ value: name.toLowerCase(), label: name }));

export const AGE_RATING_OPTIONS = [
    { value: "0", label: "All ages" },
    { value: "12", label: "12+" },
    { value: "16", label: "16+" },
    { value: "18", label: "18+" },
];

/** Highest price accepted by the backend. */
const MAX_PRICE = 32767;


// ---- New ----

export const EMPTY_DETAILS: PostDetails = { imageUrl: "", title: "", genre: null, ageRating: null, description: "" };

/** Last `key` given to a date. */
let lastKey = 0;

export function newDate(): DateDraft {
    return {
        key: String(++lastKey),
        date: "",
        venue: null,
        startTime: "",
        endTime: "",
        minPrice: "",
        maxPrice: "",
        ticketsUrl: "",
    };
}

export const emptyDates = (): PostDates => ({ mode: "single", single: newDate(), tour: [] });


// ---- Checks ----

/** What's missing from the details, or `null` if they're ready. */
export function detailsError(details: PostDetails): string | null {
    if (!details.imageUrl) return "Pick a picture for the post.";
    if (!details.title.trim()) return "A title is required.";
    return null;
}

/** Whether a price is empty, or a whole number the backend accepts. */
const isPrice = (price: string) => !price || (Number.isInteger(Number(price)) && Number(price) >= 0 && Number(price) <= MAX_PRICE);

/** What's wrong with a date, or `null` if it can be sent. */
export function dateError(date: DateDraft): string | null {
    if (!date.date || !date.venue || !date.startTime) return "Every date needs a day, a venue and a start time.";
    if (date.endTime && date.endTime < date.startTime) return "It can't end before it starts.";
    if (!isPrice(date.minPrice) || !isPrice(date.maxPrice)) return `Prices must be whole numbers from 0 to ${MAX_PRICE}.`;
    if (date.minPrice && date.maxPrice && Number(date.minPrice) > Number(date.maxPrice)) return "The minimum price can't be higher than the maximum.";
    return null;
}

/** Dates that will be posted, depending on the mode. */
export const datesOf = (dates: PostDates) => dates.mode === "single" ? [dates.single] : dates.tour;

/** What's wrong with the dates, or `null` if they can be sent. */
export function datesError(dates: PostDates): string | null {
    if (dates.mode === "tour" && dates.tour.length === 0) return "Add the dates of the tour.";
    // A tour's dates are checked as they're saved, the single one only here
    return datesOf(dates).map(dateError).find(Boolean) ?? null;
}


// ---- Sending ----

/** The date as the backend takes it. Only for dates without `dateError`. */
export function toDateBody(date: DateDraft): CreatePostDateBody {
    return {
        venue: date.venue!.id,
        startTime: `${date.date}T${date.startTime}`,
        endTime: date.endTime ? `${date.date}T${date.endTime}` : null,
        minPrice: date.minPrice ? Number(date.minPrice) : null,
        maxPrice: date.maxPrice ? Number(date.maxPrice) : null,
        ticketsUrl: date.ticketsUrl.trim() || null,
    };
}

/** `rgb(r g b)`, as `themeColor` gives it, as the `#rrggbb` the backend takes. Other colors stay as they are. */
export function toHex(color: string) {
    const channels = color.match(/^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*\)$/);
    if (!channels) return color;
    return `#${channels.slice(1).map(channel => Number(channel).toString(16).padStart(2, "0")).join("")}`;
}


// ---- Showing ----

/** Day of the month and short month of a `YYYY-MM-DD`, e.g. `{ day: "21", month: "aug" }`. */
export function dayAndMonth(date: string) {
    const day = new Date(`${date}T00:00`);
    return {
        day: String(day.getDate()).padStart(2, "0"),
        month: new Intl.DateTimeFormat(undefined, { month: "short" }).format(day).toLowerCase().replace(".", ""),
    };
}

/** A `HH:MM` in the user's format, e.g. `8:00 PM`. */
export function formatTime(time: string) {
    return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(`2000-01-01T${time}`));
}

/** `8:00 PM - 10:00 PM`, or just the start without an end. */
export const timeRange = (date: DateDraft) =>
    date.endTime ? `${formatTime(date.startTime)} - ${formatTime(date.endTime)}` : formatTime(date.startTime);
