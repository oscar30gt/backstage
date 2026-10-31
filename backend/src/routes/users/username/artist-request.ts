// /api/users/:username/artist-request — reviews the artist request of a user. Admins only.
// The states of a request are described in ArtistRequestRes (helpers.ts).

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { CONFLICT_409, CREATED_201, HttpError, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { ArtistDAO, type ArtistVO } from "../../../tables/artists.ts";
import { UserDAO } from "../../../tables/users.ts";
import { findUser, toArtistRequest } from "../helpers.ts";

/**
 * Current state of the user's request to become an artist.
 */
export const GET: RequestHandler<{ username: string }> = async (req, res) => {
    const user = await Database.transaction(db => findUser(db, req.params.username));
    res.json({ artistRequest: toArtistRequest(user) });
};

/**
 * Admin accepts the user's pending request: clears it and creates an empty artist profile, which is returned.
 */
export const POST: RequestHandler<{ username: string }> = async (req, res) => {
    const artist = await Database.transaction(async db => {
        const user = await findUser(db, req.params.username);
        if (!user.artistRequestStatus) throw new HttpError(CONFLICT_409, "User has no pending request");
        const artist: ArtistVO = { username: user.username, biography: null, genres: [], city: null };
        await UserDAO.setArtistRequest(db, user.username, null, false);
        await ArtistDAO.insert(db, artist);
        return artist;
    });
    res.status(CREATED_201).json({ artist });
};

/**
 * Admin rejects the user's pending request. Its date is kept, so the user knows it was rejected.
 */
export const DELETE: RequestHandler<{ username: string }> = async (req, res) => {
    await Database.transaction(async db => {
        const user = await findUser(db, req.params.username);
        if (!user.artistRequestStatus) throw new HttpError(CONFLICT_409, "User has no pending request");
        await UserDAO.setArtistRequest(db, user.username, user.artistRequestDate, false);
    });
    res.status(NO_CONTENT_204).end();
};
