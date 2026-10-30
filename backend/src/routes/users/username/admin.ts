// /api/users/:username/admin — gives and removes the admin role. Admins only.

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { CONFLICT_409, HttpError, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { UserDAO } from "../../../tables/users.ts";
import { findUser } from "../helpers.ts";

/**
 * Admin gives the admin role to the user.
 */
export const POST: RequestHandler<{ username: string }> = async (req, res) => {
    await Database.transaction(async db => {
        const user = await findUser(db, req.params.username);
        if (user.isAdmin) throw new HttpError(CONFLICT_409, "User is already an admin");
        await UserDAO.setAdmin(db, user.username, true);
    });
    res.status(NO_CONTENT_204).end();
};

/**
 * Admin removes the admin role of the user. Admins can remove their own.
 */
export const DELETE: RequestHandler<{ username: string }> = async (req, res) => {
    await Database.transaction(async db => {
        const user = await findUser(db, req.params.username);
        if (!user.isAdmin) throw new HttpError(CONFLICT_409, "User is not an admin");
        await UserDAO.setAdmin(db, user.username, false);
    });
    res.status(NO_CONTENT_204).end();
};
