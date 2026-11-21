// /api/users/:username/username-available — whether a username can be used to sign up. Public.

import type { RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { BAD_REQUEST_400, HttpError, INVALID_USERNAME } from "../../../middleware/errors.ts";
import { UserDAO } from "../../../persistence/tables/users.ts";

/**
 * Valid usernames, as the database checks them (users_username_format).
 */
const USERNAME_FORMAT = /^[a-z0-9_]{3,30}$/;

/**
 * Whether nobody has the username. Banned users count, as their username is still taken,
 * even if their profile is hidden.
 */
export const GET: RequestHandler<{ username: string }> = async (req, res) => {
    const { username } = req.params;
    if (!USERNAME_FORMAT.test(username)) throw new HttpError(BAD_REQUEST_400, INVALID_USERNAME);
    const user = await Database.transaction(t => UserDAO.findByUsername(t, username, true));
    res.json({ available: user === null });
};
