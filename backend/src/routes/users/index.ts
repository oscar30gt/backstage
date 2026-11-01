// /api/users — sign up and search. Mounts the routers of /me and /:username.

import { Router, type RequestHandler } from "express";
import { Database } from "../../lib/database.ts";
import { optionalAuth, requireAuth } from "../../middleware/auth.ts";
import { BAD_REQUEST_400, CREATED_201, HttpError } from "../../middleware/errors.ts";
import { UserDAO, type UserFilter, type UserVO } from "../../tables/users.ts";
import { parseBanned, parseLimit, readQuery, toPage } from "../pagination.ts";
import { isNonemptyString, toModerated, toProfile, viewerIsAdmin } from "./helpers.ts";
import { meRouter } from "./me/index.ts";
import { usernameRouter } from "./username/index.ts";

/**
 * Searches users by username or name (q), one page at a time (limit, after),
 * optionally filtered by ban (banned). total counts the matches on every page.
 * Banned users are hidden from non-admins requests.
 */
export const GET: RequestHandler = async (req, res) => {
    const { q, limit, after, banned } = readQuery(req.query, "q", "limit", "after", "banned");
    const pageSize = parseLimit(limit);
    const filter: UserFilter = { query: q?.trim() ?? null, isBanned: parseBanned(banned) };

    // One user more than asked tells whether there is a next page
    const [isAdmin, users, total] = await Database.transaction(async db => {
        const isAdmin = await viewerIsAdmin(db, res.locals.userId);
        const users = await UserDAO.search(db, { ...filter, limit: pageSize + 1, after: after?.trim() ?? null }, isAdmin);
        return [isAdmin, users, await UserDAO.count(db, filter, isAdmin)] as const;
    });

    const page = toPage(users, pageSize, "username");
    res.json({ users: page.rows.map(isAdmin ? toModerated : toProfile), total, nextCursor: page.nextCursor });
};

/**
 * Creates the profile of the user that just signed up in Supabase Auth.
 */
export const POST: RequestHandler = async (req, res) => {
    const { username, name, avatarUrl = null } = req.body ?? {};
    if (!isNonemptyString(username) || !isNonemptyString(name)) throw new HttpError(BAD_REQUEST_400, "username and name are required");
    if (avatarUrl !== null && !isNonemptyString(avatarUrl)) throw new HttpError(BAD_REQUEST_400, "avatarUrl must be non-empty text or null");

    const authId: string = res.locals.userId;
    const vo: UserVO = {
        username, name, avatarUrl, authId,
        settings: {}, artistRequestDate: null, artistRequestPending: false, isAdmin: false, isBanned: false,
    };
    await Database.transaction(db => UserDAO.insert(db, vo));
    res.status(CREATED_201).json({ user: toProfile(vo) });
};

// -------- Router ---------------------------------------------------------------------

export const usersRouter = Router();

usersRouter.route("/")
    .get(optionalAuth, GET)
    .post(requireAuth, POST);

// Before "/:username", so "me" is not treated as a username
usersRouter.use("/me", meRouter);

usersRouter.use("/:username", usernameRouter);
