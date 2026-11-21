// /api/users/me/settings — the settings of the user making the request, a JSON object whose keys the frontend chooses.
// Requires authentication (meRouter).

import type { RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { BAD_REQUEST_400, HttpError, NOT_FOUND_404 } from "../../../middleware/errors.ts";
import { UserDAO } from "../../../persistence/tables/users.ts";
import { findMe } from "../helpers.ts";

/**
 * All the settings of the user.
 */
export const GET: RequestHandler = async (_, res) => {
    const user = await Database.transaction(t => findMe(t, res.locals.username));
    res.json({ settings: user.settings });
};

/**
 * Changes only the settings sent: each first level key replaces or adds the stored one, and the rest are kept.
 */
export const PATCH: RequestHandler = async (req, res) => {
    const settings = req.body;
    // A JSON object: not null, nor an array
    if (typeof settings !== "object" || settings === null || Array.isArray(settings)) throw new HttpError(BAD_REQUEST_400, "Send an object with the settings to change");
    if (Object.keys(settings).length === 0) throw new HttpError(BAD_REQUEST_400, "Send at least one setting");

    const user = await Database.transaction(t => UserDAO.update(t, res.locals.username, { settings }));
    if (!user) throw new HttpError(NOT_FOUND_404, "You have not signed up yet");
    res.json({ settings: user.settings });
};
