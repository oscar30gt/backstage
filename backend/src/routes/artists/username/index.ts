// /api/artists/:username — the artist profile of a user.

import type { RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { findArtist } from "../helpers.ts";

/**
 * Artist profile of a user, the same for everyone. Banned artists are found only by admins,
 * and those that block the viewer are not found: the viewer sees them as users not found.
 */
export const GET: RequestHandler<{ username: string }> = async (req, res) => {
    const artist = await Database.transaction(t => findArtist(t, req.params.username, res.locals.isAdmin, res.locals.username));
    res.json({ artist });
};
