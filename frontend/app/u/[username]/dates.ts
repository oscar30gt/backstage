import type { DateRes, VenueRes } from "../../../lib/api/types";

/** Day and month of a date, e.g. `"August 21"`. */
export function formatDate(value: string) {
    return new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric" }).format(new Date(value));
}

/** Name of the venue of a date, or the artist's city (or a placeholder) while it isn't known. */
export function venueName(date: DateRes, venues: Record<number, VenueRes>, city?: string | null) {
    return (date.venue !== null && venues[date.venue]?.name) || city || "Venue to be announced";
}
