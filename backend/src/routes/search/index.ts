// /api/search — search of users, artists, posts and dates together, by relevance. Its router mounts every route under /api/search.

import { Router, type RequestHandler } from "express";
import { Database } from "../../persistence/database.ts";
import { optionalAuth } from "../../middleware/auth.ts";
import { BAD_REQUEST_400, HttpError } from "../../middleware/errors.ts";
import { ConcertDAO } from "../../persistence/tables/concerts.ts";
import { PostDAO } from "../../persistence/tables/posts.ts";
import { SearchDAO } from "../../persistence/tables/search.ts";
import { UserDAO } from "../../persistence/tables/users.ts";
import { toDateRes, type DateRes } from "../dates/helpers.ts";
import { parseLimit, readQuery } from "../pagination.ts";
import { toPostRes, type PostRes } from "../posts/helpers.ts";
import { toProfile, type UserRes } from "../users/helpers.ts";
import { parseNear } from "../location.ts";

/** Longest text searched */
const MAX_QUERY_LENGTH = 100;

/**
 * A result of a search, as the API shows it. Artists are users with an artist profile, shown as users too.
 */
export type SearchResultRes =
    | { type: "user" | "artist"; user: UserRes }
    | { type: "post"; post: PostRes }
    | { type: "date"; date: DateRes };

/**
 * The after parameter of the search: how many results the previous pages showed.
 * @returns the number of results, 0 if missing
 * @throws HttpError 400 if it is not a non-negative integer
 */
function parseOffset(after: string | undefined): number {
    if (after === undefined) return 0;
    const offset = /^\d+$/.test(after.trim()) ? Number(after.trim()) : NaN;
    if (!Number.isSafeInteger(offset)) throw new HttpError(BAD_REQUEST_400, "after must be a non-negative integer");
    return offset;
}

/**
 * Searches users, artists, posts and, around a point (location, max_distance), upcoming dates, by relevance,
 * one page at a time (limit, after). The cursor is the number of results shown so far.
 * total counts the results on every page. Banned users and their content are hidden from everyone.
 * The posts and dates of the artists in a block with the viewer, in either direction, are hidden from it,
 * and the users that block it are shown as "User not found" (see `toProfile`), as users even if they are artists.
 */
export const GET: RequestHandler = async (req, res) => {
    const query = readQuery(req.query, "q", "location", "max_distance", "limit", "after");
    const text = query.q?.trim() ?? "";
    if (text === "") throw new HttpError(BAD_REQUEST_400, "q is required");
    if (text.length > MAX_QUERY_LENGTH) throw new HttpError(BAD_REQUEST_400, `q must be at most ${MAX_QUERY_LENGTH} characters`);
    const near = parseNear(query.location, query.max_distance);
    const limit = parseLimit(query.limit);
    const offset = parseOffset(query.after);

    const [results, total] = await Database.transaction(async t => {
        const viewer: string | null = res.locals.username;
        const { hits, total } = await SearchDAO.rank(t, { query: text, near, viewer, limit, offset });

        // The rows of the results, read at once for each table
        const keysOf = (...types: string[]) => hits.filter(hit => types.includes(hit.type)).map(hit => hit.key);
        const [users, posts, dates] = await Promise.all([
            UserDAO.findAllByUsername(t, keysOf("user", "artist") as string[], viewer),
            PostDAO.findAllById(t, keysOf("post") as number[], viewer),
            ConcertDAO.findAllById(t, keysOf("date") as number[], viewer),
        ]);
        const usersByKey = new Map(users.map(user => [user.username, user]));
        const postsByKey = new Map(posts.map(post => [post.id, post]));
        const datesByKey = new Map(dates.map(date => [date.id, date]));

        // In the order they were ranked
        const results = hits.flatMap((hit): SearchResultRes[] => {
            if (hit.type === "user" || hit.type === "artist") {
                const user = usersByKey.get(hit.key);
                return user ? [{ type: user.blocksViewer ? "user" : hit.type, user: toProfile(user) }] : [];
            }
            const post = hit.type === "post" ? postsByKey.get(hit.key) : undefined;
            if (post) return [{ type: "post", post: toPostRes(post) }];
            const date = hit.type === "date" ? datesByKey.get(hit.key) : undefined;
            return date ? [{ type: "date", date: toDateRes(date) }] : [];
        });
        return [results, total] as const;
    });

    const shown = offset + limit;
    res.json({ results, total, nextCursor: shown < total ? shown : null });
};


// -------- Router -----------------------------------------------------------------------


export const searchRouter = Router();

searchRouter.route("/")
    .get(optionalAuth, GET);
