// /api/users/:username/artist-request — the artist request of a user, for admins to review it.
// Admins only. The states of a request are described in ArtistRequestRes (users/helpers.ts).

import type { RequestHandler } from "express";
import { Database } from "../../../../lib/database.ts";
import { findUser, toArtistRequest } from "../../helpers.ts";

/**
 * Current state of the user's request to become an artist.
 */
export const GET: RequestHandler<{ username: string }> = async (req, res) => {
    const user = await Database.transaction(db => findUser(db, req.params.username));
    res.json({ artistRequest: toArtistRequest(user) });
};
