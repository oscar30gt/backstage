// Helpers shared by the routes that read dates (concerts). Not a route: it only converts, reads and finds dates.
// Dates are created with their post (POST /api/posts) and deleted with it: they are never changed on their own.

import type { Database } from "../../lib/database.ts";
import { HttpError, NOT_FOUND_404 } from "../../middleware/errors.ts";
import { ConcertDAO, type ConcertVO, type VenueInfo } from "../../tables/concerts.ts";
import { PostDAO } from "../../tables/posts.ts";
import { UserDAO } from "../../tables/users.ts";
import { toLocationRes, type LocationRes } from "../location.ts";
import { parseId } from "../pagination.ts";


// -------- Responses ------------------------------------------------------------------


/**
 * What the API shows of the venue of a date: its location is null for custom venues.
 */
export type VenueRes = {
    name: string;
    location: LocationRes | null;
    meta: Record<string, unknown> | null;
};

/**
 * Converts the venue of a concert to what the API shows of it.
 */
export function toVenueRes({ name, location, meta }: VenueInfo): VenueRes {
    return { name, location: location === null ? null : toLocationRes(location), meta };
}

/**
 * What the API shows of a date: the same for everyone.
 */
export type DateRes = {
    id: number;
    post: number;
    venue: VenueRes;
    startTime: string;
    endTime: string | null;
    minPrice: number | null;
    maxPrice: number | null;
    ticketsUrl: string | null;
};

/**
 * Converts a ConcertVO to what the API shows of a date.
 */
export function toDateRes(date: ConcertVO): DateRes {
    return {
        id: date.id, post: date.post, venue: toVenueRes(date.venue),
        startTime: date.startTime, endTime: date.endTime, minPrice: date.minPrice, maxPrice: date.maxPrice, ticketsUrl: date.ticketsUrl,
    };
}

// -------- Dates of the request -------------------------------------------------------

/**
 * The date in the path. Used by the routes under /api/dates/:id.
 * @param includeBanned whether the dates of the posts of banned artists are found too
 * @throws HttpError 404 if there is no such date, or the id is not a positive integer
 */
export async function findDate(db: Database, id: string, includeBanned = false): Promise<ConcertVO> {
    const dateId = parseId(id);
    const date = dateId === null ? null : await ConcertDAO.findById(db, dateId, includeBanned);
    if (!date) throw new HttpError(NOT_FOUND_404, "Date not found");
    return date;
}

/**
 * Whether the user making the request is the artist of the post of the date, for the routes that show more to it.
 * Banned artists are not: they act as if they were not logged in.
 * @param authId the auth id set by `optionalAuth`, or undefined if anonymous (no query then)
 */
export async function viewerOwnsDate(db: Database, authId: string | undefined, date: ConcertVO): Promise<boolean> {
    if (authId === undefined) return false;
    const viewer = await UserDAO.findByAuthId(db, authId);
    if (viewer === null) return false;
    const post = await PostDAO.findById(db, date.post);
    return post?.owner === viewer.username;
}
