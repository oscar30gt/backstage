// /api/users/:username/liked-posts — the posts liked by a user. Likes are public: anyone can list them.

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { parseAfterId, parseIncludeTimestamps, parseLimit, readQuery } from "../../pagination.ts";
import { listLikedPosts } from "../../posts/helpers.ts";
import { findUser, findViewer } from "../helpers.ts";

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

    const page = await Database.transaction(async db => {
        const viewer = await findViewer(db, res.locals.userId);
        const user = await findUser(db, req.params.username, viewer?.isAdmin ?? false, viewer?.username ?? null);
        if (user.blocksViewer) return { posts: [], total: 0, nextCursor: null };
        return listLikedPosts(db, user.username, pageSize, afterId, viewer?.username ?? null, withTimestamps);
    });
    res.json(page);
};
