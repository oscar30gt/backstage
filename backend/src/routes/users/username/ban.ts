// /api/users/:username/ban — bans and unbans a user. Admins only.
// The ban is saved in the database: banned users are hidden from everyone but admins,
// and the routes that read the user making the request reject it with 403.

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { CONFLICT_409, HttpError, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { UserDAO } from "../../../tables/users.ts";
import { findUser } from "../helpers.ts";

/**
 * Admin bans the user.
 */
export const POST: RequestHandler<{ username: string }> = async (req, res) => {
    await Database.transaction(async db => {
        const user = await findUser(db, req.params.username);
        if (user.banned) throw new HttpError(CONFLICT_409, "User is already banned");
        await UserDAO.setBanned(db, user.username, true);
    });
    res.status(NO_CONTENT_204).end();
};

/**
 * Admin removes the ban of the user.
 */
export const DELETE: RequestHandler<{ username: string }> = async (req, res) => {
    await Database.transaction(async db => {
        const user = await findUser(db, req.params.username);
        if (!user.banned) throw new HttpError(CONFLICT_409, "User is not banned");
        await UserDAO.setBanned(db, user.username, false);
    });
    res.status(NO_CONTENT_204).end();
};
