// /api/users/:username/ban — whether a user is banned, and bans and unbans it. Admins only.
// The ban is saved in the database: banned users are hidden from everyone but admins,
// and the routes that read the user making the request reject it with 403.

import type { RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { CONFLICT_409, HttpError, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { UserDAO } from "../../../persistence/tables/users.ts";
import { findUser } from "../helpers.ts";

/**
 * Whether the user is banned.
 */
export const GET: RequestHandler<{ username: string }> = async (req, res) => {
    const user = await Database.transaction(t => findUser(t, req.params.username));
    res.json({ isBanned: user.isBanned });
};

/**
 * Admin bans the user.
 */
export const POST: RequestHandler<{ username: string }> = async (req, res) => {
    await Database.transaction(async t => {
        const user = await findUser(t, req.params.username);
        if (user.isBanned) throw new HttpError(CONFLICT_409, "User is already banned");
        await UserDAO.setBanned(t, user.username, true);
    });
    res.status(NO_CONTENT_204).end();
};

/**
 * Admin removes the ban of the user.
 */
export const DELETE: RequestHandler<{ username: string }> = async (req, res) => {
    await Database.transaction(async t => {
        const user = await findUser(t, req.params.username);
        if (!user.isBanned) throw new HttpError(CONFLICT_409, "User is not banned");
        await UserDAO.setBanned(t, user.username, false);
    });
    res.status(NO_CONTENT_204).end();
};
