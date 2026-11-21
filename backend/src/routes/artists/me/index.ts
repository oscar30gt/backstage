// /api/artists/me — the artist profile of the user making the request.
// Requires authentication (artistsRouter).

import type { RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { BAD_REQUEST_400, HttpError, NOT_FOUND_404 } from "../../../middleware/errors.ts";
import { ArtistDAO } from "../../../persistence/tables/artists.ts";
import { isNonemptyString } from "../../users/helpers.ts";

/** Message for a user that has no artist profile */
export const NOT_AN_ARTIST = "You are not an artist";

/**
 * Artist profile of the user making the request.
 */
export const GET: RequestHandler = async (_, res) => {
    const artist = await Database.transaction(t => ArtistDAO.findByUsername(t, res.locals.username, true));
    if (!artist) throw new HttpError(NOT_FOUND_404, NOT_AN_ARTIST);
    res.json({ artist });
};

/**
 * Changes only the fields sent of the user's artist profile. A null biography or city removes it.
 */
export const PATCH: RequestHandler = async (req, res) => {
    const { biography, city } = req.body ?? {};
    if (biography === undefined && city === undefined) throw new HttpError(BAD_REQUEST_400, "Send biography and/or city");
    if (biography !== undefined && biography !== null && !isNonemptyString(biography)) throw new HttpError(BAD_REQUEST_400, "biography must be non-empty text or null");
    if (city !== undefined && city !== null && !isNonemptyString(city)) throw new HttpError(BAD_REQUEST_400, "city must be non-empty text or null");

    const artist = await Database.transaction(t => ArtistDAO.update(t, res.locals.username, { biography, city }));
    if (!artist) throw new HttpError(NOT_FOUND_404, NOT_AN_ARTIST);
    res.json({ artist });
};
