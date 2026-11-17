// /api/posts — search and creation of posts. Its router mounts every route under /api/posts.

import { Router, type RequestHandler } from "express";
import { Database } from "../../lib/database.ts";
import { readGenres } from "../../lib/genres.ts";
import { optionalAuth, requireAuth } from "../../middleware/auth.ts";
import { BAD_REQUEST_400, CREATED_201, FORBIDDEN_403, HttpError, NOT_FOUND_404 } from "../../middleware/errors.ts";
import { ArtistDAO } from "../../tables/artists.ts";
import { ConcertDAO } from "../../tables/concerts.ts";
import { PostDAO, type PostFilter } from "../../tables/posts.ts";
import { MentionDAO } from "../../tables/mentions.ts";
import { parseAfterId, parseDay, parseLimit, readQuery } from "../pagination.ts";
import { findMe, findViewer } from "../users/helpers.ts";
import { parseNear } from "../location.ts";
import { readNewPost, toPostPage, toPostRes } from "./helpers.ts";
import * as comments from "./id/comments.ts";
import * as dates from "./id/dates.ts";
import * as id from "./id/index.ts";
import * as like from "./id/like.ts";
import * as likes from "./id/likes.ts";
import * as report from "./id/report.ts";

/** The values of the type parameter */
const TYPES = ["tour", "single"];

/**
 * A price parameter: a non-negative integer.
 * @param name the name of the parameter, for the error
 * @returns the price, or null if missing
 * @throws HttpError 400 if it is not a non-negative integer
 */
function parsePrice(value: string | undefined, name: string): number | null {
    if (value === undefined) return null;
    const price = value.trim() === "" ? NaN : Number(value);
    if (!Number.isInteger(price) || price < 0) throw new HttpError(BAD_REQUEST_400, `${name} must be a non-negative integer`);
    return price;
}

/**
 * Lists posts, newest first, one page at a time (limit, after), filtered by artists, creation day
 * (created_after, created_before), age rating, genres and type, and by their dates: distance (location,
 * max_distance), start day (starts_after, starts_before) and price (min_price, max_price), all of them
 * met by the same date. total counts the matches on every page.
 * The posts of banned artists are hidden from everyone, admins included, and those of the artists that block
 * the user making the request from it. liked tells whether that user likes each post.
 */
export const GET: RequestHandler = async (req, res) => {
    const query = readQuery(req.query,
        "limit", "after", "artists", "created_after", "created_before", "max_age_rating", "genres", "type",
        "location", "max_distance", "starts_after", "starts_before", "min_price", "max_price");
    const pageSize = parseLimit(query.limit);
    const afterId = parseAfterId(query.after);

    const maxAgeRating = query.max_age_rating === undefined ? null : Number(query.max_age_rating);
    if (maxAgeRating !== null && !Number.isInteger(maxAgeRating)) throw new HttpError(BAD_REQUEST_400, "max_age_rating must be an integer");
    if (query.type !== undefined && !TYPES.includes(query.type)) throw new HttpError(BAD_REQUEST_400, "type must be tour or single");

    const artists = query.artists?.split(",").map(username => username.trim().toLowerCase()).filter(username => username !== "") ?? [];
    const genres = readGenres(query.genres?.split(",") ?? [], "genres");
    const filter: PostFilter = {
        artists: artists.length > 0 ? artists : null,
        createdFrom: parseDay(query.created_after, "created_after"),
        createdUntil: parseDay(query.created_before, "created_before"),
        maxAgeRating,
        genres: genres.length > 0 ? genres : null,
        type: (query.type ?? null) as PostFilter["type"],
        near: parseNear(query.location, query.max_distance),
        startsFrom: parseDay(query.starts_after, "starts_after"),
        startsUntil: parseDay(query.starts_before, "starts_before"),
        minPrice: parsePrice(query.min_price, "min_price"),
        maxPrice: parsePrice(query.max_price, "max_price"),
    };

    const page = await Database.transaction(async db => {
        const viewer = await findViewer(db, res.locals.userId);
        // One post more than asked tells whether there is a next page
        const posts = await PostDAO.search(db, { ...filter, limit: pageSize + 1, after: afterId }, viewer?.username ?? null);
        return toPostPage(posts, pageSize, await PostDAO.count(db, filter, viewer?.username ?? null));
    });
    res.json(page);
};

/**
 * Creates a post owned by the artist making the request, with its dates (concerts) and mentions.
 */
export const POST: RequestHandler = async (req, res) => {
    const { post, mentions, dates } = readNewPost(req.body);

    const created = await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        if (!await ArtistDAO.findByUsername(db, me.username, true)) throw new HttpError(FORBIDDEN_403, "Only artists can create posts");
        if (mentions.includes(me.username)) throw new HttpError(BAD_REQUEST_400, "You cannot mention yourself");

        const vo = await PostDAO.insert(db, { ...post, owner: me.username });
        const concerts = await ConcertDAO.insertAll(db, dates.map(date => ({ ...date, post: vo.id })));
        const mentioned = mentions.length === 0 ? [] : await MentionDAO.insertAll(db, vo.id, mentions);
        if (mentioned.length < mentions.length) throw new HttpError(NOT_FOUND_404, "Mentioned artist not found");
        return { ...vo, mentions: mentioned, concerts, likeCount: 0, commentCount: 0, liked: false };
    });
    res.status(CREATED_201).json({ post: toPostRes(created) });
};

// -------- Router ---------------------------------------------------------------------

export const postsRouter = Router();

postsRouter.route("/")
    .get(optionalAuth, GET)
    .post(requireAuth, POST);

postsRouter.route("/:id")
    .get(optionalAuth, id.GET)
    .delete(requireAuth, id.DELETE);

postsRouter.route("/:id/dates")
    .get(optionalAuth, dates.GET);

postsRouter.route("/:id/like").all(requireAuth)
    .get(like.GET)
    .post(like.POST)
    .delete(like.DELETE);

postsRouter.route("/:id/likes")
    .get(optionalAuth, likes.GET);

postsRouter.route("/:id/comments")
    .get(optionalAuth, comments.GET)
    .post(requireAuth, comments.POST);

postsRouter.route("/:id/report")
    .post(requireAuth, report.POST);
