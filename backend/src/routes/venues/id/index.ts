// /api/venues/:id — a venue. Anyone can read it; only admins delete it.

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { HttpError, NOT_FOUND_404, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { VenueDAO } from "../../../tables/venues.ts";
import { parseId } from "../../pagination.ts";
import { findVenue, toVenueRes } from "../helpers.ts";

/**
 * The venue, the same for everyone.
 */
export const GET: RequestHandler<{ id: string }> = async (req, res) => {
    const venue = await Database.transaction(db => findVenue(db, req.params.id));
    res.json({ venue: toVenueRes(venue) });
};

/**
 * Admin deletes the venue. Its concerts are kept, without venue.
 */
export const DELETE: RequestHandler<{ id: string }> = async (req, res) => {
    const id = parseId(req.params.id);
    const deleted = id !== null && await Database.transaction(db => VenueDAO.delete(db, id));
    if (!deleted) throw new HttpError(NOT_FOUND_404, "Venue not found");
    res.status(NO_CONTENT_204).end();
};
