// /api/users/me/artist-request — the artist request of the user making the request.
// Requires authentication (meRouter). The states of a request are described in ArtistRequestRes (helpers.ts).

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { CONFLICT_409, CREATED_201, HttpError, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { ArtistDAO } from "../../../tables/artists.ts";
import { UserDAO } from "../../../tables/users.ts";
import { findMe, toArtistRequest } from "../helpers.ts";

/** 
 * Current state of the user's request to become an artist.
 */
export const GET: RequestHandler = async (_, res) => {
    const user = await Database.transaction(db => findMe(db, res.locals.userId));
    res.json({ artistRequest: toArtistRequest(user) });
};

/** 
 * Regular user makes a request to become an artist.
 */
export const POST: RequestHandler = async (_, res) => {
    const date = new Date();
    await Database.transaction(async db => {
        const user = await findMe(db, res.locals.userId);
        if (await ArtistDAO.findByUsername(db, user.username, true)) throw new HttpError(CONFLICT_409, "You are already an artist");
        if (user.artistRequestDate !== null) throw new HttpError(CONFLICT_409, "You already have a request pending or rejected");
        await UserDAO.setArtistRequest(db, user.username, date, true);
    });
    res.status(CREATED_201).json({ artistRequest: toArtistRequest({ artistRequestDate: date, artistRequestStatus: true }) });
};

/** 
 * Removes the current user's request to become an artist.
 */
export const DELETE: RequestHandler = async (_, res) => {
    await Database.transaction(async db => {
        const user = await findMe(db, res.locals.userId);
        if (user.artistRequestDate === null) throw new HttpError(CONFLICT_409, "You have no request");
        await UserDAO.setArtistRequest(db, user.username, null, false);
    });
    res.status(NO_CONTENT_204).end();
};
