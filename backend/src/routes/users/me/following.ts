// /api/users/me/following — the public profiles of the artists followed by the user making the request.
// Their artist profiles are read from /api/artists/:username. To follow and unfollow one, see /api/artists/:username/follow.
// Requires authentication (meRouter), and rejects banned users when it reads them (see findMe).

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { parseLimit, readQuery } from "../../pagination.ts";
import { findMe, listFollowing } from "../helpers.ts";

/**
 * Public profiles of the artists the user follows, one page at a time (limit, after). total counts them all.
 * Banned artists are hidden.
 */
export const GET: RequestHandler = async (req, res) => {
    const { limit, after } = readQuery(req.query, "limit", "after");
    const pageSize = parseLimit(limit);

    const page = await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        return listFollowing(db, me.username, pageSize, after?.trim() ?? null);
    });
    res.json(page);
};
