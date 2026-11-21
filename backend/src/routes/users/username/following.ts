// /api/users/:username/following — the public profiles of the artists followed by a user. Follows are public: anyone can list them.
// Their artist profiles are read from /api/artists/:username.

import type { RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { parseIncludeTimestamps, parseLimit, readQuery } from "../../pagination.ts";
import { findUser, listFollowing } from "../helpers.ts";

/**
 * Public profiles of the artists the user follows, one page at a time (limit, after),
 * each with when it was followed if asked for (includeTimestamps). total counts them all.
 * Banned artists are hidden. Banned users are found only by admins.
 * Artists that block the viewer are shown as "User not found", and a user that blocks it follows nobody.
 */
export const GET: RequestHandler<{ username: string }> = async (req, res) => {
    const { limit, after, includeTimestamps } = readQuery(req.query, "limit", "after", "includeTimestamps");
    const pageSize = parseLimit(limit);
    const withTimestamps = parseIncludeTimestamps(includeTimestamps);

    const viewer: string | null = res.locals.username;

    const isAdmin: boolean = res.locals.isAdmin;

    const page = await Database.transaction(async t => {
        const user = await findUser(t, req.params.username, isAdmin, viewer);
        if (user.blocksViewer) return { following: [], total: 0, nextCursor: null };
        return listFollowing(t, user.username, pageSize, after?.trim() ?? null, withTimestamps, viewer);
    });
    res.json(page);
};
