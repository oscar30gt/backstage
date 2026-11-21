// /api/users/me/liked-posts — the posts liked by the user making the request.
// To like and unlike a post, see /api/posts/:id/like.
// Requires authentication (meRouter).

import type { RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { parseAfterId, parseIncludeTimestamps, parseLimit, readQuery } from "../../pagination.ts";
import { listLikedPosts } from "../../posts/helpers.ts";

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

    const me: string = res.locals.username;

    const page = await Database.transaction(async t => {
        return listLikedPosts(t, me, pageSize, afterId, me, withTimestamps);
    });
    res.json(page);
};
