// /api/feed — the personalized feed of posts. Its router mounts every route under /api/feed.

import { Router, type RequestHandler } from "express";
import { Database } from "../../lib/database.ts";
import { optionalAuth } from "../../middleware/auth.ts";
import { BAD_REQUEST_400, HttpError } from "../../middleware/errors.ts";
import { PostDAO } from "../../tables/posts.ts";
import { parseId, parseLimit, readQuery } from "../pagination.ts";
import { toPostRes } from "../posts/helpers.ts";
import { findViewer } from "../users/helpers.ts";

/** Most posts that seen can leave out */
const MAX_SEEN = 500;

/**
 * The seen parameter: comma separated ids of the posts already shown. Empty values are ignored,
 * and repeats count once.
 * @returns the ids, [] if missing
 * @throws HttpError 400 if one is not a positive integer, or there are more than `MAX_SEEN`
 */
function parseSeen(seen: string | undefined): number[] {
    const values = seen?.split(",").map(value => value.trim()).filter(value => value !== "") ?? [];
    const ids = values.map(parseId);
    if (ids.includes(null)) throw new HttpError(BAD_REQUEST_400, "seen must be comma separated post ids");
    const unique = [...new Set(ids as number[])];
    if (unique.length > MAX_SEEN) throw new HttpError(BAD_REQUEST_400, `seen can have at most ${MAX_SEEN} ids`);
    return unique;
}

/**
 * Draws posts with upcoming concerts for the user making the request (limit of them), at random but weighted
 * by the genres it likes and the artists it follows, leaving out those already shown (seen).
 * Each request draws again: there are no pages. The posts of banned artists and the user's own posts are left out.
 * Banned users and users that have not signed up are anonymous: every post has the same chance.
 */
export const GET: RequestHandler = async (req, res) => {
    const query = readQuery(req.query, "limit", "seen");
    const limit = parseLimit(query.limit);
    const seen = parseSeen(query.seen);

    const posts = await Database.transaction(async db => {
        const viewer = await findViewer(db, res.locals.userId);
        return PostDAO.feed(db, { seen, limit }, viewer?.username ?? null);
    });
    res.json({ posts: posts.map(toPostRes) });
};

// -------- Router ---------------------------------------------------------------------

export const feedRouter = Router();

feedRouter.route("/")
    .get(optionalAuth, GET);
