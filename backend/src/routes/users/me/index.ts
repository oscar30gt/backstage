// /api/users/me — the profile of the user making the request.
// Every route under /me requires authentication (requireAuth), which rejects banned users and those that have not signed up.

import { Router, type RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { deleteSupabaseFolder, deleteSupabaseUser } from "../../../lib/supabase.ts";
import { requireAuth } from "../../../middleware/auth.ts";
import { BAD_REQUEST_400, HttpError, NOT_FOUND_404, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { ArtistDAO } from "../../../persistence/tables/artists.ts";
import { UserDAO } from "../../../persistence/tables/users.ts";
import { isNonemptyString } from "../../validation.ts";
import { findMe, toAccount } from "../helpers.ts";
import * as artistRequest from "./artist-request.ts";
import * as beens from "./beens.ts";
import * as blocked from "./blocked.ts";
import * as comments from "./comments.ts";
import * as following from "./following.ts";
import * as likedPosts from "./liked-posts.ts";
import * as settings from "./settings.ts";
import * as wannagos from "./wannagos.ts";

/**
 * Profile of the user making the request, with its roles and its settings.
 */
export const GET: RequestHandler = async (req, res) => {
    const account = await Database.transaction(async t => {
        const user = await findMe(t, res.locals.username);
        return toAccount(user, await ArtistDAO.exists(t, user.username));
    });
    res.json({ user: account });
};

/**
 * Changes only the fields sent of the user's profile. A null avatarUrl removes it.
 * The settings are changed in their own route (settings.ts).
 */
export const PATCH: RequestHandler = async (req, res) => {
    const { name, avatarUrl } = req.body ?? {};
    if (name === undefined && avatarUrl === undefined) throw new HttpError(BAD_REQUEST_400, "Send name and/or avatarUrl");
    if (name !== undefined && !isNonemptyString(name)) throw new HttpError(BAD_REQUEST_400, "name must be non-empty text");
    if (avatarUrl !== undefined && avatarUrl !== null && !isNonemptyString(avatarUrl)) throw new HttpError(BAD_REQUEST_400, "avatarUrl must be non-empty text or null");

    const account = await Database.transaction(async t => {
        const user = await UserDAO.update(t, res.locals.username, { name, avatarUrl });
        if (!user) throw new HttpError(NOT_FOUND_404, "You have not signed up yet");
        return toAccount(user, await ArtistDAO.exists(t, user.username));
    });
    res.json({ user: account });
};

/**
 * Deletes the user's profile, everything that depends on it, its pictures and its Supabase Auth account.
 * Supabase is reached inside the transaction: if it fails, the profile is kept.
 * Banned users cannot delete their profile.
 */
export const DELETE: RequestHandler = async (req, res) => {
    const username: string = res.locals.username;
    await Database.transaction(async t => {
        // Read for its auth id, which names its Supabase account and its pictures folder
        const { authId } = await findMe(t, username);
        await UserDAO.delete(t, username);
        // Supabase Auth refuses to delete accounts that own Storage objects
        await deleteSupabaseFolder(authId);
        await deleteSupabaseUser(authId);
    });
    res.status(NO_CONTENT_204).end();
};


// -------- Router -----------------------------------------------------------------------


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

meRouter.route("/settings")
    .get(settings.GET)
    .patch(settings.PATCH);

meRouter.route("/following")
    .get(following.GET);

meRouter.route("/blocked")
    .get(blocked.GET);

meRouter.route("/liked-posts")
    .get(likedPosts.GET);

meRouter.route("/comments")
    .get(comments.GET);

meRouter.route("/beens")
    .get(beens.GET);

meRouter.route("/wannagos")
    .get(wannagos.GET);
