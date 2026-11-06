// /api/users/me/settings — the settings of the user making the request, a JSON object whose keys the frontend chooses.
// Requires authentication (meRouter).

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { assertNotBanned } from "../../../middleware/auth.ts";
import { BAD_REQUEST_400, HttpError, NOT_FOUND_404 } from "../../../middleware/errors.ts";
import { UserDAO } from "../../../tables/users.ts";
import { findMe, isPlainObject } from "../helpers.ts";

/**
 * All the settings of the user.
 */
export const GET: RequestHandler = async (_, res) => {
    const user = await Database.transaction(db => findMe(db, res.locals.userId));
    res.json({ settings: user.settings });
};

/**
 * Changes only the settings sent: each first level key replaces or adds the stored one, and the rest are kept.
 */
export const PATCH: RequestHandler = async (req, res) => {
    const settings = req.body;
    if (!isPlainObject(settings)) throw new HttpError(BAD_REQUEST_400, "Send an object with the settings to change");
    if (Object.keys(settings).length === 0) throw new HttpError(BAD_REQUEST_400, "Send at least one setting");

    // Checked after updating, in a single query: throwing rolls the changes of a banned user back
    const user = await Database.transaction(async db => {
        const user = await UserDAO.updateByAuthId(db, res.locals.userId, { settings });
        if (!user) throw new HttpError(NOT_FOUND_404, "You have not signed up yet");
        assertNotBanned(user);
        return user;
    });
    res.json({ settings: user.settings });
};
