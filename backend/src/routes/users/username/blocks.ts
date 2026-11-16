// /api/users/:username/block — whether the user making the request blocks another user.
// Requires authentication.

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { BAD_REQUEST_400, CONFLICT_409, HttpError, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { BlocksDAO } from "../../../tables/blocks.ts";
import { findMe, findUser } from "../helpers.ts";

/**
 * Whether the authenticated user blocks the target user.
 */
export const GET: RequestHandler<{ username: string }> = async (req, res) => {
    const blocked = await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        const target = await findUser(db, req.params.username);
        return BlocksDAO.exists(db, me.username, target.username);
    });
    res.json({ blocked });
};

/**
 * The authenticated user blocks the target user.
 */
export const POST: RequestHandler<{ username: string }> = async (req, res) => {
    await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        if (me.username === req.params.username) throw new HttpError(BAD_REQUEST_400, "You cannot block yourself");
        const target = await findUser(db, req.params.username);
        await BlocksDAO.insert(db, me.username, target.username);
    });
    res.status(NO_CONTENT_204).end();
};

/**
 * The authenticated user unblocks the target user.
 */
export const DELETE: RequestHandler<{ username: string }> = async (req, res) => {
    await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        const target = await findUser(db, req.params.username);
        if (!await BlocksDAO.delete(db, me.username, target.username)) {
            throw new HttpError(CONFLICT_409, "You have not blocked this user");
        }
    });
    res.status(NO_CONTENT_204).end();
};