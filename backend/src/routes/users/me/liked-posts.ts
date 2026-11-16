// /api/users/me/liked-posts — the posts liked by the user making the request.
// To like and unlike a post, see /api/posts/:id/like.
// Requires authentication (meRouter), and rejects banned users when it reads them (see findMe).

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { parseAfterId, parseIncludeTimestamps, parseLimit, readQuery } from "../../pagination.ts";
import { listLikedPosts } from "../../posts/helpers.ts";
import { findMe } from "../helpers.ts";

/**
 * Posts the user likes, the latest liked first, one page at a time (limit, after),
 * each with when it was liked if asked for (includeTimestamps). total counts them all.
 * The posts of banned artists are hidden. liked is true in all of them.
 */
export const GET: RequestHandler = async (req, res) => {
    const { limit, after, includeTimestamps } = readQuery(req.query, "limit", "after", "includeTimestamps");
    const pageSize = parseLimit(limit);
    const afterId = parseAfterId(after);
    const withTimestamps = parseIncludeTimestamps(includeTimestamps);

    const page = await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        return listLikedPosts(db, me.username, pageSize, afterId, me.username, withTimestamps);
    });
    res.json(page);
};
