// /api/users/:username/artist-request/reject — rejects the artist request of a user. Admins only.

import type { RequestHandler } from "express";
import { Database } from "../../../../lib/database.ts";
import { CONFLICT_409, HttpError, NO_CONTENT_204 } from "../../../../middleware/errors.ts";
import { UserDAO } from "../../../../tables/users.ts";
import { findUser } from "../../helpers.ts";

/**
 * Admin rejects the user's pending request. Its date is kept, so the user knows it was rejected.
 */
export const POST: RequestHandler<{ username: string }> = async (req, res) => {
    await Database.transaction(async db => {
        const user = await findUser(db, req.params.username);
        if (!user.artistRequestPending) throw new HttpError(CONFLICT_409, "User has no pending request");
        await UserDAO.setArtistRequest(db, user.username, user.artistRequestDate, false);
    });
    res.status(NO_CONTENT_204).end();
};
