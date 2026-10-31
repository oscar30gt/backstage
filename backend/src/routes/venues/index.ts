// /api/venues — search and creation of venues. Its router mounts every route under /api/venues.

import { Router, type RequestHandler } from "express";
import { Database } from "../../lib/database.ts";
import { requireAdmin, requireAuth } from "../../middleware/auth.ts";
import { BAD_REQUEST_400, CREATED_201, HttpError } from "../../middleware/errors.ts";
import { VenueDAO, type VenueFilter, type VenueVO } from "../../tables/venues.ts";
import { parseAfterId, parseLimit, readQuery, toPage } from "../pagination.ts";
import { findMe, isNonemptyString } from "../users/helpers.ts";
import { parseNear, readLocation, toVenueRes } from "./helpers.ts";
import * as id from "./id/index.ts";

/**
 * Lists venues sorted by name, one page at a time (limit, after), optionally only those near
 * a point (location, max_distance). total counts the matches on every page.
 */
export const GET: RequestHandler = async (req, res) => {
    const { limit, after, location, max_distance } = readQuery(req.query, "limit", "after", "location", "max_distance");
    const pageSize = parseLimit(limit);
    const afterId = parseAfterId(after);
    const filter: VenueFilter = { near: parseNear(location, max_distance) };

    // One venue more than asked tells whether there is a next page
    const [venues, total] = await Database.transaction(async db => {
        const venues = await VenueDAO.search(db, { ...filter, limit: pageSize + 1, after: afterId });
        return [venues, await VenueDAO.count(db, filter)] as const;
    });

    const page = toPage(venues, pageSize, "id");
    res.json({ venues: page.rows.map(toVenueRes), total, nextCursor: page.nextCursor });
};

/**
 * Creates a venue, with the id of the external API it is taken from. Any user can create one,
 * and nobody owns it.
 */
export const POST: RequestHandler = async (req, res) => {
    const { id, name, location } = req.body ?? {};
    if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(BAD_REQUEST_400, "id must be a positive integer");
    if (!isNonemptyString(name)) throw new HttpError(BAD_REQUEST_400, "name is required");
    const venue: VenueVO = { id, name, coordinates: readLocation(location) };

    await Database.transaction(async db => {
        await findMe(db, res.locals.userId);
        await VenueDAO.insert(db, venue);
    });
    res.status(CREATED_201).json({ venue: toVenueRes(venue) });
};

// -------- Router ---------------------------------------------------------------------

export const venuesRouter = Router();

venuesRouter.route("/")
    .get(GET)
    .post(requireAuth, POST);

venuesRouter.route("/:id")
    .get(id.GET)
    .delete(requireAdmin, id.DELETE);
