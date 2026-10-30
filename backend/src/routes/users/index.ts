// /api/users — sign up and search. Mounts the routers of /me and /:username.

import { Router, type RequestHandler } from "express";
import { Database } from "../../lib/database.ts";
import { optionalAuth, requireAuth } from "../../middleware/auth.ts";
import { BAD_REQUEST_400, CREATED_201, HttpError } from "../../middleware/errors.ts";
import { UserDAO, type UserVO } from "../../tables/users.ts";
import { isNonemptyString, toModerated, toProfile, viewerIsAdmin } from "./helpers.ts";
import { meRouter } from "./me/index.ts";
import { usernameRouter } from "./username/index.ts";


const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/**
 * Searches users by username or name (q), one page at a time (limit, after), 
 * optionally filtered by ban (banned).
 * Banned users are hidden from non-admins requests.
 */
export const GET: RequestHandler = async (req, res) => {

    const { q, limit, after, banned } = req.query;
    if ([q, limit, after, banned].some(v => v !== undefined && typeof v !== "string"))
        throw new HttpError(BAD_REQUEST_400, "q, limit, after and banned can be sent once each");

    const size = limit === undefined ? DEFAULT_LIMIT : Number(limit);
    if (!Number.isInteger(size)) throw new HttpError(BAD_REQUEST_400, "limit must be an integer");
    if (banned !== undefined && banned !== "true" && banned !== "false")
        throw new HttpError(BAD_REQUEST_400, "banned must be true or false");

    // One user more than asked tells whether there is a next page
    const pageSize = Math.min(Math.max(size, 1), MAX_LIMIT);
    const [isAdmin, users] = await Database.transaction(async db => {
        const isAdmin = await viewerIsAdmin(db, res.locals.userId);
        const users = await UserDAO.search(db, {
            query: typeof q === "string" ? q.trim() : null,
            limit: pageSize + 1,
            after: typeof after === "string" ? after.trim() : null,
            banned: banned === undefined ? undefined : banned === "true",
        }, isAdmin);
        return [isAdmin, users] as const;
    });

    const hasMore = users.length > pageSize;
    if (hasMore) users.pop();

    res.json({
        users: users.map(isAdmin ? toModerated : toProfile),
        nextCursor: hasMore ? users[users.length - 1].username : null,
    });
};

/**
 * Creates the profile of the user that just signed up in Supabase Auth.
 */
export const POST: RequestHandler = async (req, res) => {
    const { username, name, avatar = null } = req.body ?? {};
    if (!isNonemptyString(username) || !isNonemptyString(name)) throw new HttpError(BAD_REQUEST_400, "username and name are required");
    if (avatar !== null && !isNonemptyString(avatar)) throw new HttpError(BAD_REQUEST_400, "avatar must be non-empty text or null");

    const authId: string = res.locals.userId;
    const vo: UserVO = {
        username, name, profilePic: avatar, authId,
        settings: {}, artistRequestDate: null, artistRequestStatus: false, isAdmin: false, banned: false,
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
