// /api/users/me/artist-request — the artist request of the user making the request.
// Requires authentication (meRouter). The states of a request are described in ArtistRequestRes (helpers.ts).

import type { RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { CONFLICT_409, HttpError, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { ArtistDAO } from "../../../persistence/tables/artists.ts";
import { UserDAO } from "../../../persistence/tables/users.ts";
import { findMe, toArtistRequest } from "../helpers.ts";

/** 
 * Current state of the user's request to become an artist.
 */
export const GET: RequestHandler = async (_, res) => {
    const artistRequest = await Database.transaction(async t => {
        const user = await findMe(t, res.locals.username);
        return toArtistRequest(user, await ArtistDAO.exists(t, user.username));
    });
    res.json({ artistRequest });
};

/** 
 * Regular user makes a request to become an artist.
 */
export const POST: RequestHandler = async (_, res) => {
    await Database.transaction(async t => {
        const user = await findMe(t, res.locals.username);
        if (await ArtistDAO.exists(t, user.username)) throw new HttpError(CONFLICT_409, "You are already an artist");
        if (user.artistRequestDate !== null) throw new HttpError(CONFLICT_409, "You already have a request pending or rejected");
        await UserDAO.setArtistRequest(t, user.username, new Date(), true);
    });
    res.status(NO_CONTENT_204).end();
};

/** 
 * Removes the current user's request to become an artist.
 */
export const DELETE: RequestHandler = async (_, res) => {
    await Database.transaction(async t => {
        const user = await findMe(t, res.locals.username);
        if (user.artistRequestDate === null) throw new HttpError(CONFLICT_409, "You have no request");
        await UserDAO.setArtistRequest(t, user.username, null, false);
    });
    res.status(NO_CONTENT_204).end();
};
