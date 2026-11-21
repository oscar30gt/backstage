// /api/users/:username/artist-request/accept — accepts the artist request of a user. Admins only.

import type { RequestHandler } from "express";
import { Database } from "../../../../persistence/database.ts";
import { CONFLICT_409, CREATED_201, HttpError } from "../../../../middleware/errors.ts";
import { ArtistDAO, type ArtistDetails, type ArtistVO } from "../../../../persistence/tables/artists.ts";
import { UserDAO } from "../../../../persistence/tables/users.ts";
import { findUser } from "../../helpers.ts";

/**
 * Admin accepts the user's pending request: clears it and creates an empty artist profile, which is returned.
 */
export const POST: RequestHandler<{ username: string }> = async (req, res) => {
    const artist = await Database.transaction(async t => {
        const user = await findUser(t, req.params.username);
        if (!user.artistRequestPending) throw new HttpError(CONFLICT_409, "User has no pending request");
        const artist: ArtistVO = { username: user.username, biography: null, city: null };
        await UserDAO.setArtistRequest(t, user.username, null, false);
        if (!await ArtistDAO.insert(t, artist)) throw new HttpError(CONFLICT_409, "User is already an artist");
        return artist;
    });
    const created: ArtistDetails = { ...artist, followers: 0 };
    res.status(CREATED_201).json({ artist: created });
};
