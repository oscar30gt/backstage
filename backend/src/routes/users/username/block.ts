// /api/users/:username/block — whether the user making the request blocks a user.
// A user that blocks another sees it as usual, but stops seeing its content in the feed and the search.
// The blocked user sees it as "User not found", and none of its content: it can't interact with it.
// Requires authentication (usernameRouter).

import type { RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { BAD_REQUEST_400, CONFLICT_409, HttpError, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { BlockedDAO } from "../../../persistence/tables/blocked.ts";
import { findUser } from "../helpers.ts";

/**
 * Whether the user blocks the user in the path.
 */
export const GET: RequestHandler<{ username: string }> = async (req, res) => {
    const me: string = res.locals.username;
    const blocked = await Database.transaction(async t => {
        const user = await findUser(t, req.params.username);
        return BlockedDAO.exists(t, me, user.username);
    });
    res.json({ blocked });
};

/**
 * The user blocks the user in the path, which can't be banned. Neither follows the other any more.
 */
export const POST: RequestHandler<{ username: string }> = async (req, res) => {
    const me: string = res.locals.username;
    await Database.transaction(async t => {
        if (me === req.params.username) throw new HttpError(BAD_REQUEST_400, "You cannot block yourself");
        const user = await findUser(t, req.params.username, false);
        if (!await BlockedDAO.insert(t, me, user.username)) throw new HttpError(CONFLICT_409, "You already block this user");
    });
    res.status(NO_CONTENT_204).end();
};

/**
 * The user stops blocking the user in the path, even if it is banned.
 */
export const DELETE: RequestHandler<{ username: string }> = async (req, res) => {
    const me: string = res.locals.username;
    await Database.transaction(async t => {
        const user = await findUser(t, req.params.username);
        if (!await BlockedDAO.delete(t, me, user.username)) throw new HttpError(CONFLICT_409, "You do not block this user");
    });
    res.status(NO_CONTENT_204).end();
};
