// /api/users/:username/liked-posts — the posts liked by a user. Likes are public: anyone can list them.

import type { RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { parseAfterId, parseIncludeTimestamps, parseLimit, readQuery } from "../../pagination.ts";
import { listLikedPosts } from "../../posts/helpers.ts";
import { findUser } from "../helpers.ts";

/**
 * Posts the user likes, the latest liked first, one page at a time (limit, after),
 * each with when it was liked if asked for (includeTimestamps). total counts them all.
 * The posts of banned artists, and of those that block the viewer, are hidden. liked tells whether the user
 * making the request (not the one in the path) likes each post. Banned users are found only by admins.
 * A user that blocks the viewer likes nothing.
 */
export const GET: RequestHandler<{ username: string }> = async (req, res) => {
    const { limit, after, includeTimestamps } = readQuery(req.query, "limit", "after", "includeTimestamps");
    const pageSize = parseLimit(limit);
    const afterId = parseAfterId(after);
    const withTimestamps = parseIncludeTimestamps(includeTimestamps);

    const viewer: string | null = res.locals.username;

    const isAdmin: boolean = res.locals.isAdmin;

    const page = await Database.transaction(async t => {
        const user = await findUser(t, req.params.username, isAdmin, viewer);
        if (user.blocksViewer) return { posts: [], total: 0, nextCursor: null };
        return listLikedPosts(t, user.username, pageSize, afterId, viewer, withTimestamps);
    });
    res.json(page);
};
