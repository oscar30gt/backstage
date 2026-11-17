// /api/users/:username/block — whether the user making the request blocks a user.
// A user that blocks another sees it as usual, but stops seeing its content in the feed and the search.
// The blocked user sees it as "User not found", and none of its content: it can't interact with it.
// Requires authentication (usernameRouter).

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { BAD_REQUEST_400, CONFLICT_409, HttpError, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { BlockedDAO } from "../../../tables/blocked.ts";
import { findMe, findUser } from "../helpers.ts";

/**
 * Whether the user blocks the user in the path.
 */
export const GET: RequestHandler<{ username: string }> = async (req, res) => {
    const blocked = await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        const user = await findUser(db, req.params.username);
        return BlockedDAO.exists(db, me.username, user.username);
    });
    res.json({ blocked });
};

/**
 * The user blocks the user in the path, which can't be banned. Neither follows the other any more.
 */
export const POST: RequestHandler<{ username: string }> = async (req, res) => {
    await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        if (me.username === req.params.username) throw new HttpError(BAD_REQUEST_400, "You cannot block yourself");
        const user = await findUser(db, req.params.username, false);
        await BlockedDAO.insert(db, me.username, user.username);
    });
    res.status(NO_CONTENT_204).end();
};

/**
 * The user stops blocking the user in the path, even if it is banned.
 */
export const DELETE: RequestHandler<{ username: string }> = async (req, res) => {
    await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        const user = await findUser(db, req.params.username);
        if (!await BlockedDAO.delete(db, me.username, user.username)) throw new HttpError(CONFLICT_409, "You do not block this user");
    });
    res.status(NO_CONTENT_204).end();
};
