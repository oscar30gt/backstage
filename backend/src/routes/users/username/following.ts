// /api/users/:username/following — the public profiles of the artists followed by a user. Follows are public: anyone can list them.
// Their artist profiles are read from /api/artists/:username.

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { parseIncludeTimestamps, parseLimit, readQuery } from "../../pagination.ts";
import { findUser, listFollowing, viewerIsAdmin } from "../helpers.ts";

/**
 * Public profiles of the artists the user follows, one page at a time (limit, after),
 * each with when it was followed if asked for (includeTimestamps). total counts them all.
 * Banned artists are hidden. Banned users are found only by admins.
 */
export const GET: RequestHandler<{ username: string }> = async (req, res) => {
    const { limit, after, includeTimestamps } = readQuery(req.query, "limit", "after", "includeTimestamps");
    const pageSize = parseLimit(limit);
    const withTimestamps = parseIncludeTimestamps(includeTimestamps);

    const page = await Database.transaction(async db => {
        const user = await findUser(db, req.params.username, await viewerIsAdmin(db, res.locals.userId));
        return listFollowing(db, user.username, pageSize, after?.trim() ?? null, withTimestamps);
    });
    res.json(page);
};
