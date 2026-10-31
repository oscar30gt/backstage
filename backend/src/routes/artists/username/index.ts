// /api/artists/:username — the artist profile of a user.

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { viewerIsAdmin } from "../../users/helpers.ts";
import { findArtist } from "../helpers.ts";

/**
 * Artist profile of a user, the same for everyone. Banned artists are found only by admins.
 */
export const GET: RequestHandler<{ username: string }> = async (req, res) => {
    const artist = await Database.transaction(async db =>
        findArtist(db, req.params.username, await viewerIsAdmin(db, res.locals.userId)));
    res.json({ artist });
};
