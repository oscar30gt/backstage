// /api/dates — search of dates (the concerts of the posts). Its router mounts every route under /api/dates.
// Dates are only read here: they are created with their post and deleted with it.

import { Router, type RequestHandler } from "express";
import { Database } from "../../lib/database.ts";
import { BAD_REQUEST_400, HttpError } from "../../middleware/errors.ts";
import { ConcertDAO, type ConcertFilter } from "../../tables/concerts.ts";
import { parseAfterId, parseDay, parseId, parseLimit, readQuery, toPage } from "../pagination.ts";
import { parseNear } from "../venues/helpers.ts";
import { toDateRes } from "./helpers.ts";
import * as id from "./id/index.ts";

/**
 * Lists dates by start time, one page at a time (limit, after), optionally filtered by venue,
 * distance (location, max_distance) and start day (starts_after, starts_before). total counts the matches on every page.
 * The dates of the posts of banned artists are hidden from everyone.
 */
export const GET: RequestHandler = async (req, res) => {
    const query = readQuery(req.query, "limit", "after", "venue", "location", "max_distance", "starts_after", "starts_before");
    const pageSize = parseLimit(query.limit);
    const after = parseAfterId(query.after);

    const venue = query.venue === undefined ? null : parseId(query.venue.trim());
    if (query.venue !== undefined && venue === null) throw new HttpError(BAD_REQUEST_400, "venue must be a positive integer");
    const filter: ConcertFilter = {
        post: null,
        venue,
        near: parseNear(query.location, query.max_distance),
        startsFrom: parseDay(query.starts_after, "starts_after"),
        startsUntil: parseDay(query.starts_before, "starts_before"),
    };

    // One date more than asked tells whether there is a next page
    const [dates, total] = await Database.transaction(async db => {
        const dates = await ConcertDAO.search(db, { ...filter, limit: pageSize + 1, after });
        return [dates, await ConcertDAO.count(db, filter)] as const;
    });

    const page = toPage(dates, pageSize, "id");
    res.json({ dates: page.rows.map(toDateRes), total, nextCursor: page.nextCursor });
};

// -------- Router ---------------------------------------------------------------------

export const datesRouter = Router();

datesRouter.route("/")
    .get(GET);

datesRouter.route("/:id")
    .get(id.GET);
