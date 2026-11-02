// {domain}/api/users

import { Router, type RequestHandler } from "express";
import { Database } from "../../lib/database.ts";
import { requireAuth } from "../../middleware/auth.ts";
import { BAD_REQUEST_400, CREATED_201, HttpError } from "../../middleware/errors.ts";
import { UserDAO, type UserVO } from "../../tables/users.ts";
import * as me from "./me.ts";
import * as username from "./username.ts";


// -------- Helpers shared by the routes -----------------------------------------------


/** 
 * What the API shows of a user: never its auth id 
 * Auth id is not sensitive, but it is for internal use and useless to the client.
 */
export type UserRes = {
    username: string;
    name: string;
    avatar: string | null;
};

/**
 * Converts a UserVO to what the API shows of a user.
 */
export function toProfile({ username, name, profilePic }: UserVO): UserRes {
    return { username, name, avatar: profilePic };
}

/** Whether the value is a string with something other than whitespace */
export const isNonemptyString = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";


// -------- /api/users  -----------------------------------------------------------------


const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/** GET ?q=&limit=&after=&includeBanned= — searches users by username or name, one page at a time */
const GET: RequestHandler = async (req, res) => {

    const { q, limit, after, includeBanned = "false" } = req.query;
    if ([q, limit, after, includeBanned].some(v => v !== undefined && typeof v !== "string")) 
        throw new HttpError(BAD_REQUEST_400, "q, limit, after and includeBanned can be sent once each");

    const size = limit === undefined ? DEFAULT_LIMIT : Number(limit);
    if (!Number.isInteger(size)) throw new HttpError(BAD_REQUEST_400, "limit must be an integer");
    if (includeBanned !== "true" && includeBanned !== "false") throw new HttpError(BAD_REQUEST_400, "includeBanned must be true or false");

    // One user more than asked tells whether there is a next page
    const pageSize = Math.min(Math.max(size, 1), MAX_LIMIT);
    const users = await Database.asAnonymous(db => UserDAO.search(db, {
        query: isNonemptyString(q) ? q : null,
        limit: pageSize + 1,
        after: isNonemptyString(after) ? after : null,
    }, includeBanned === "true"));

    const hasMore = users.length > pageSize;
    if (hasMore) users.pop();
    
    res.json({ users: users.map(toProfile), nextCursor: hasMore ? users[users.length - 1].username : null });
};

/** POST — creates the profile of the user that just signed up in Supabase Auth */
const POST: RequestHandler = async (req, res) => {
    const { username, name, avatar = null } = req.body ?? {};
    if (!isNonemptyString(username) || !isNonemptyString(name)) throw new HttpError(BAD_REQUEST_400, "username and name are required");
    if (avatar !== null && !isNonemptyString(avatar)) throw new HttpError(BAD_REQUEST_400, "avatar must be non-empty text or null");

    const authId: string = res.locals.userId;
    const vo: UserVO = {
        username, name, profilePic: avatar, authId,
        settings: {}, artistRequestDate: null, artistRequestStatus: false, isAdmin: false, banned: false,
    };
    await Database.asUser(authId, db => UserDAO.insert(db, vo));
    res.status(CREATED_201).json({ user: toProfile(vo) });
};


// -------- Router ---------------------------------------------------------------------


export const usersRouter = Router();

usersRouter.route("/")
    .get(GET)
    .post(requireAuth, POST);

usersRouter.route("/me").all(requireAuth) // Before ":username", so "me" is not treated as a username
    .get(me.GET)
    .patch(me.PATCH)
    .put(me.PUT)
    .delete(me.DELETE);

usersRouter.route("/me/artist-request").all(requireAuth)
    .post(me.requestArtist);

usersRouter.route("/:username")
    .get(username.GET);
