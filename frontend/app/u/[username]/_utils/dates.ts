import type { DateRes, VenueRes } from "../../../../lib/api/types";

/**
 * Name of the venue of a date, or the artist's city (or a placeholder) while it isn't known.
 */
export function venueName(date: DateRes, venues: Record<number, VenueRes>, city?: string | null) {
    return (date.venue !== null && venues[date.venue]?.name) || city || "Venue to be announced";
}
