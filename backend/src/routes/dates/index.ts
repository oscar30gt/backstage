// /api/dates — search of dates (the concerts of the posts). Its router mounts every route under /api/dates.
// Dates are created with their post and deleted with it: here they are only read, marked (been, wannago) and reported.

import { Router, type RequestHandler } from "express";
import { Database } from "../../lib/database.ts";
import { optionalAuth, requireAuth } from "../../middleware/auth.ts";
import { ConcertDAO, type ConcertFilter } from "../../tables/concerts.ts";
import { parseAfterId, parseDay, parseLimit, readQuery, toPage } from "../pagination.ts";
import { parseNear } from "../location.ts";
import { findViewer } from "../users/helpers.ts";
import { toDateRes } from "./helpers.ts";
import * as been from "./id/been.ts";
import * as beens from "./id/beens.ts";
import * as id from "./id/index.ts";
import * as report from "./id/report.ts";
import * as wannago from "./id/wannago.ts";
import * as wannagos from "./id/wannagos.ts";

/**
 * Lists dates by start time, one page at a time (limit, after), optionally filtered by
 * distance (location, max_distance) and start day (starts_after, starts_before). total counts the matches on every page.
 * The dates of the posts of banned artists are hidden from everyone, and those of the artists that block
 * the user making the request from it.
 */
export const GET: RequestHandler = async (req, res) => {
    const query = readQuery(req.query, "limit", "after", "location", "max_distance", "starts_after", "starts_before");
    const pageSize = parseLimit(query.limit);
    const after = parseAfterId(query.after);

    const filter: ConcertFilter = {
        post: null,
        near: parseNear(query.location, query.max_distance),
        startsFrom: parseDay(query.starts_after, "starts_after"),
        startsUntil: parseDay(query.starts_before, "starts_before"),
    };

    // One date more than asked tells whether there is a next page
    const [dates, total] = await Database.transaction(async db => {
        const viewer = (await findViewer(db, res.locals.userId))?.username ?? null;
        const dates = await ConcertDAO.search(db, { ...filter, limit: pageSize + 1, after }, viewer);
        return [dates, await ConcertDAO.count(db, filter, viewer)] as const;
    });

    const page = toPage(dates, pageSize, "id");
    res.json({ dates: page.rows.map(toDateRes), total, nextCursor: page.nextCursor });
};

// -------- Router ---------------------------------------------------------------------

export const datesRouter = Router();

datesRouter.route("/")
    .get(optionalAuth, GET);

datesRouter.route("/:id")
    .get(optionalAuth, id.GET);

datesRouter.route("/:id/been").all(requireAuth)
    .get(been.GET)
    .post(been.POST)
    .delete(been.DELETE);

datesRouter.route("/:id/wannago").all(requireAuth)
    .get(wannago.GET)
    .post(wannago.POST)
    .delete(wannago.DELETE);

datesRouter.route("/:id/beens")
    .get(optionalAuth, beens.GET);

datesRouter.route("/:id/wannagos")
    .get(optionalAuth, wannagos.GET);

datesRouter.route("/:id/report")
    .post(requireAuth, report.POST);
