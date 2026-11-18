// /api/artists/:username/follow — whether the user making the request follows an artist.
// Requires authentication (artistsRouter). The artists that block the user are not found.

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { BAD_REQUEST_400, CONFLICT_409, HttpError, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { FollowingDAO } from "../../../tables/following.ts";
import { findArtist } from "../helpers.ts";

/**
 * Whether the user follows the artist.
 */
export const GET: RequestHandler<{ username: string }> = async (req, res) => {
    const me: string = res.locals.username;
    const following = await Database.transaction(async db => {
        const artist = await findArtist(db, req.params.username, false, me);
        return FollowingDAO.exists(db, me, artist.username);
    });
    res.json({ following });
};

/**
 * The user follows the artist.
 */
export const POST: RequestHandler<{ username: string }> = async (req, res) => {
    const me: string = res.locals.username;
    if (me === req.params.username) throw new HttpError(BAD_REQUEST_400, "You cannot follow yourself");
    await Database.transaction(async db => {
        const artist = await findArtist(db, req.params.username, false, me);
        if (!await FollowingDAO.insert(db, me, artist.username)) throw new HttpError(CONFLICT_409, "You already follow this artist");
    });
    res.status(NO_CONTENT_204).end();
};

/**
 * The user stops following the artist.
 */
export const DELETE: RequestHandler<{ username: string }> = async (req, res) => {
    const me: string = res.locals.username;
    await Database.transaction(async db => {
        const artist = await findArtist(db, req.params.username, false, me);
        if (!await FollowingDAO.delete(db, me, artist.username)) throw new HttpError(CONFLICT_409, "You do not follow this artist");
    });
    res.status(NO_CONTENT_204).end();
};
