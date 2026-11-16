// /api/artists/me — the artist profile of the user making the request.
// Requires authentication (artistsRouter), and rejects banned users when it reads them (see findMe).

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { readGenres } from "../../../lib/genres.ts";
import { BAD_REQUEST_400, HttpError, NOT_FOUND_404 } from "../../../middleware/errors.ts";
import { ArtistDAO } from "../../../tables/artists.ts";
import { findMe, isNonemptyString } from "../../users/helpers.ts";

/** Message for a user that has no artist profile */
export const NOT_AN_ARTIST = "You are not an artist";

/**
 * Artist profile of the user making the request.
 */
export const GET: RequestHandler = async (_, res) => {
    const artist = await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        return ArtistDAO.findByUsername(db, me.username, true);
    });
    if (!artist) throw new HttpError(NOT_FOUND_404, NOT_AN_ARTIST);
    res.json({ artist });
};

/**
 * Changes only the fields sent of the user's artist profile. A null biography or city removes it,
 * and the genres (each one of the app) replace the stored ones.
 */
export const PATCH: RequestHandler = async (req, res) => {
    const { biography, genres, city } = req.body ?? {};
    if (biography === undefined && genres === undefined && city === undefined) throw new HttpError(BAD_REQUEST_400, "Send biography, genres and/or city");
    if (biography !== undefined && biography !== null && !isNonemptyString(biography)) throw new HttpError(BAD_REQUEST_400, "biography must be non-empty text or null");
    if (city !== undefined && city !== null && !isNonemptyString(city)) throw new HttpError(BAD_REQUEST_400, "city must be non-empty text or null");
    if (genres !== undefined && !(Array.isArray(genres) && genres.every(isNonemptyString))) throw new HttpError(BAD_REQUEST_400, "genres must be a list of non-empty text");

    const artist = await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        return ArtistDAO.update(db, me.username, { biography, city, genres: genres === undefined ? undefined : readGenres(genres, "genres") });
    });
    if (!artist) throw new HttpError(NOT_FOUND_404, NOT_AN_ARTIST);
    res.json({ artist });
};
