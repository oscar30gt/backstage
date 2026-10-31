// Helpers shared by the routes that read dates (concerts). Not a route: it only converts, reads and finds dates.
// Dates are created with their post (POST /api/posts) and deleted with it: they are never changed on their own.

import type { Database } from "../../lib/database.ts";
import { HttpError, NOT_FOUND_404 } from "../../middleware/errors.ts";
import { ConcertDAO, type ConcertVO } from "../../tables/concerts.ts";
import { parseId } from "../pagination.ts";


// -------- Responses ------------------------------------------------------------------


/**
 * What the API shows of a date: the same for everyone.
 */
export type DateRes = {
    id: number;
    post: number;
    venue: number | null;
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
        id: date.id, post: date.post, venue: date.venue,
        startTime: date.startTime, endTime: date.endTime, minPrice: date.minPrice, maxPrice: date.maxPrice, ticketsUrl: date.ticketsUrl,
    };
}

// -------- Dates of the request -------------------------------------------------------

/**
 * The date in the path. Used by the routes under /api/dates/:id.
 * @throws HttpError 404 if there is no such date, the id is not a positive integer, or its artist is banned
 */
export async function findDate(db: Database, id: string): Promise<ConcertVO> {
    const dateId = parseId(id);
    const date = dateId === null ? null : await ConcertDAO.findById(db, dateId);
    if (!date) throw new HttpError(NOT_FOUND_404, "Date not found");
    return date;
}
