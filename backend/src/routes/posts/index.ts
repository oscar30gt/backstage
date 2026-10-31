// /api/posts — search and creation of posts. Its router mounts every route under /api/posts.

import { Router, type RequestHandler } from "express";
import { Database } from "../../lib/database.ts";
import { requireAuth } from "../../middleware/auth.ts";
import { BAD_REQUEST_400, CREATED_201, FORBIDDEN_403, HttpError, NOT_FOUND_404 } from "../../middleware/errors.ts";
import { ArtistDAO } from "../../tables/artists.ts";
import { ConcertDAO } from "../../tables/concerts.ts";
import { PostDAO, type PostFilter } from "../../tables/posts.ts";
import { PostMentionDAO } from "../../tables/post_mentions.ts";
import { toGenres } from "../artists/helpers.ts";
import { parseAfterId, parseDay, parseLimit, readQuery, toPage } from "../pagination.ts";
import { findMe } from "../users/helpers.ts";
import { readNewPost, toPostRes } from "./helpers.ts";
import * as dates from "./id/dates.ts";
import * as id from "./id/index.ts";

/** The values of the type parameter */
const TYPES = ["tour", "single"];

/**
 * Lists posts, newest first, one page at a time (limit, after), filtered by artists, creation day
 * (published_after, published_before), age rating, genres and type. total counts the matches on every page.
 * The posts of banned artists are hidden from everyone, admins included.
 */
export const GET: RequestHandler = async (req, res) => {
    const query = readQuery(req.query,
        "limit", "after", "artists", "published_after", "published_before", "max_age_rating", "genres", "type");
    const pageSize = parseLimit(query.limit);
    const afterId = parseAfterId(query.after);

    const maxAgeRating = query.max_age_rating === undefined ? null : Number(query.max_age_rating);
    if (maxAgeRating !== null && !Number.isInteger(maxAgeRating)) throw new HttpError(BAD_REQUEST_400, "max_age_rating must be an integer");
    if (query.type !== undefined && !TYPES.includes(query.type)) throw new HttpError(BAD_REQUEST_400, "type must be tour or single");

    const artists = query.artists?.split(",").map(username => username.trim().toLowerCase()).filter(username => username !== "") ?? [];
    const genres = toGenres(query.genres?.split(",") ?? []);
    const filter: PostFilter = {
        artists: artists.length > 0 ? artists : null,
        createdFrom: parseDay(query.published_after, "published_after"),
        createdUntil: parseDay(query.published_before, "published_before"),
        maxAgeRating,
        genres: genres.length > 0 ? genres : null,
        type: (query.type ?? null) as PostFilter["type"],
    };

    // One post more than asked tells whether there is a next page
    const [posts, total] = await Database.transaction(async db => {
        const posts = await PostDAO.search(db, { ...filter, limit: pageSize + 1, after: afterId });
        return [posts, await PostDAO.count(db, filter)] as const;
    });

    const page = toPage(posts, pageSize, "id");
    res.json({ posts: page.rows.map(toPostRes), total, nextCursor: page.nextCursor });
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
        const concertCount = await ConcertDAO.insertAll(db, dates.map(date => ({ ...date, post: vo.id })));
        const mentioned = mentions.length === 0 ? [] : await PostMentionDAO.insertAll(db, vo.id, mentions);
        if (mentioned.length < mentions.length) throw new HttpError(NOT_FOUND_404, "Mentioned artist not found");
        return { ...vo, mentions: mentioned, concertCount };
    });
    res.status(CREATED_201).json({ post: toPostRes(created) });
};

// -------- Router ---------------------------------------------------------------------

export const postsRouter = Router();

postsRouter.route("/")
    .get(GET)
    .post(requireAuth, POST);

postsRouter.route("/:id")
    .get(id.GET)
    .delete(requireAuth, id.DELETE);

postsRouter.route("/:id/dates")
    .get(dates.GET);
