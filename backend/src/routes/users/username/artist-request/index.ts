// /api/users/:username/artist-request — the artist request of a user, for admins to review it.
// Admins only. The states of a request are described in ArtistRequestRes (users/helpers.ts).

import type { RequestHandler } from "express";
import { Database } from "../../../../persistence/database.ts";
import { ArtistDAO } from "../../../../persistence/tables/artists.ts";
import { findUser, toArtistRequest } from "../../helpers.ts";

/**
 * Current state of the user's request to become an artist.
 */
export const GET: RequestHandler<{ username: string }> = async (req, res) => {
    const artistRequest = await Database.transaction(async t => {
        const user = await findUser(t, req.params.username);
        return toArtistRequest(user, await ArtistDAO.exists(t, user.username));
    });
    res.json({ artistRequest });
};
