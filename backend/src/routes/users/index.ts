// /api/users — sign up and search. Mounts the routers of /me and /:username.

import { Router, type RequestHandler } from "express";
import { Database } from "../../persistence/database.ts";
import { readGenres } from "../../lib/genres.ts";
import { optionalAuth, requireToken } from "../../middleware/auth.ts";
import { BAD_REQUEST_400, CONFLICT_409, CREATED_201, FORBIDDEN_403, HttpError } from "../../middleware/errors.ts";
import { FAVORITE_GENRES, GenreAffinityDAO } from "../../persistence/tables/genre_affinity.ts";
import { UserDAO, type FoundUserVO, type UserFilter, type UserVO } from "../../persistence/tables/users.ts";
import { parseBanned, parseBoolean, parseLimit, readQuery, toPage } from "../pagination.ts";
import { isNonemptyString } from "../validation.ts";
import { toModerated, toProfile } from "./helpers.ts";
import { meRouter } from "./me/index.ts";
import { usernameRouter } from "./username/index.ts";

/**
 * Searches users by username or name (q), one page at a time (limit, after),
 * optionally filtered by ban (banned) and, only for admins, by pending artist request (pending_request).
 * total counts the matches on every page.
 * Banned users are hidden from non-admins requests, and those that block the viewer are shown
 * to non-admins as "User not found" (see `toProfile`).
 */
export const GET: RequestHandler = async (req, res) => {
    const { q, limit, after, banned, pending_request } = readQuery(req.query, "q", "limit", "after", "banned", "pending_request");
    const pageSize = parseLimit(limit);
    const pendingRequest = parseBoolean(pending_request, "pending_request");
    const filter: UserFilter = { query: q?.trim() ?? null, isBanned: parseBanned(banned), pendingRequest };
    const viewer: string | null = res.locals.username;
    const isAdmin: boolean = res.locals.isAdmin;
    if (pendingRequest !== undefined && !isAdmin) throw new HttpError(FORBIDDEN_403, "Only admins can filter by artist request");

    // One user more than asked tells whether there is a next page
    const [users, total] = await Database.transaction(async t => {
        const search = { ...filter, limit: pageSize + 1, after: after?.trim() ?? null, viewer: isAdmin ? null : viewer };
        const users = await UserDAO.search(t, search, isAdmin);
        return [users, await UserDAO.count(t, filter, isAdmin)] as const;
    });

    const page = toPage(users, pageSize, "username");
    // The pending requests also say when they were made
    const toUser = !isAdmin ? toProfile
        : pendingRequest ? (user: FoundUserVO) => ({ ...toModerated(user), requestedAt: user.relationDate }) : toModerated;
    res.json({ users: page.rows.map(toUser), total, nextCursor: page.nextCursor });
};

/** Message for genres that are not 3 different genres */
const GENRES_COUNT = `genres must be a list of ${FAVORITE_GENRES} genres`;

/**
 * Creates the profile of the user that just signed up in Supabase Auth, with its 3 favorite genres,
 * which start its recommendations.
 */
export const POST: RequestHandler = async (req, res) => {
    const { username, name, avatarUrl = null, genres } = req.body ?? {};
    if (!isNonemptyString(username) || !isNonemptyString(name)) throw new HttpError(BAD_REQUEST_400, "username and name are required");
    if (avatarUrl !== null && !isNonemptyString(avatarUrl)) throw new HttpError(BAD_REQUEST_400, "avatarUrl must be non-empty text or null");
    // Repeats count once, so ["Rock", "Rock", "Pop"] are 2
    if (!Array.isArray(genres) || !genres.every(isNonemptyString) || new Set(genres).size !== FAVORITE_GENRES) throw new HttpError(BAD_REQUEST_400, GENRES_COUNT);
    const favorites = readGenres(genres, "genres");

    const authId: string = res.locals.authId;
    const vo: UserVO = {
        username, name, avatarUrl, authId,
        settings: {}, artistRequestDate: null, artistRequestPending: false, isAdmin: false, isBanned: false,
    };
    // In the same transaction: if the user cannot be created, it gets no genres
    await Database.transaction(async t => {
        if (!await UserDAO.insert(t, vo)) throw new HttpError(CONFLICT_409, "The username is taken, or you already signed up");
        await GenreAffinityDAO.insertInitial(t, username, favorites);
    });
    res.status(CREATED_201).json({ user: toProfile(vo) });
};


// -------- Router -----------------------------------------------------------------------


export const usersRouter = Router();

usersRouter.route("/")
    .get(optionalAuth, GET)
    .post(requireToken, POST);

// Before "/:username", so "me" is not treated as a username
usersRouter.use("/me", meRouter);

usersRouter.use("/:username", usernameRouter);
