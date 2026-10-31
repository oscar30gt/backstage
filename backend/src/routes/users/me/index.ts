// /api/users/me — the profile of the user making the request.
// Every route under /me requires authentication, and rejects banned users when it reads them (see findMe).

import { Router, type RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { deleteSupabaseUser } from "../../../lib/supabase.ts";
import { assertNotBanned, requireAuth } from "../../../middleware/auth.ts";
import { BAD_REQUEST_400, HttpError, NOT_FOUND_404, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { UserDAO } from "../../../tables/users.ts";
import { findMe, isNonemptyString, isPlainObject, toAccount } from "../helpers.ts";
import * as artistRequest from "./artist-request.ts";
import * as following from "./following.ts";

/**
 * Profile of the user making the request, with its role and its settings.
 */
export const GET: RequestHandler = async (req, res) => {
    const user = await Database.transaction(db => findMe(db, res.locals.userId));
    res.json({ user: toAccount(user) });
};

/**
 * Changes only the fields sent of the user's profile. A null avatar removes it, and the settings are merged.
 */
export const PATCH: RequestHandler = async (req, res) => {
    const { name, avatar, settings } = req.body ?? {};
    if (name === undefined && avatar === undefined && settings === undefined) throw new HttpError(BAD_REQUEST_400, "Send name, avatar and/or settings");
    if (name !== undefined && !isNonemptyString(name)) throw new HttpError(BAD_REQUEST_400, "name must be non-empty text");
    if (avatar !== undefined && avatar !== null && !isNonemptyString(avatar)) throw new HttpError(BAD_REQUEST_400, "avatar must be non-empty text or null");
    if (settings !== undefined && !isPlainObject(settings)) throw new HttpError(BAD_REQUEST_400, "settings must be an object");

    // Checked after updating, in a single query: throwing rolls the changes of a banned user back
    const user = await Database.transaction(async db => {
        const user = await UserDAO.updateByAuthId(db, res.locals.userId, { name, profilePic: avatar, settings });
        if (!user) throw new HttpError(NOT_FOUND_404, "You have not signed up yet");
        assertNotBanned(user);
        return user;
    });
    res.json({ user: toAccount(user) });
};

/**
 * Deletes the user's profile, everything that depends on it, and its Supabase Auth account.
 * The account is deleted inside the transaction: if that fails, the profile is kept.
 * Without a profile only the Supabase Auth account is deleted, e.g. one Supabase created when
 * logging in with Google or Spotify for the first time, which the frontend discards.
 * Banned users cannot delete their account.
 */
export const DELETE: RequestHandler = async (req, res) => {
    const authId: string = res.locals.userId;
    await Database.transaction(async db => {
        const user = await UserDAO.findByAuthId(db, authId, true);
        if (user) {
            assertNotBanned(user);
            await UserDAO.deleteByAuthId(db, authId);
        }
        await deleteSupabaseUser(authId);
    });
    res.status(NO_CONTENT_204).end();
};

// -------- Router ---------------------------------------------------------------------

export const meRouter = Router();

meRouter.use(requireAuth);

meRouter.route("/")
    .get(GET)
    .patch(PATCH)
    .delete(DELETE);

meRouter.route("/artist-request")
    .get(artistRequest.GET)
    .post(artistRequest.POST)
    .delete(artistRequest.DELETE);

meRouter.route("/following")
    .get(following.GET)
    .post(following.POST)
    .delete(following.DELETE);
