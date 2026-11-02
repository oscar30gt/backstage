// /api/users/me — the profile of the user making the request. Every method requires authentication.

import type { RequestHandler } from "express";
import { Database } from "../../lib/database.ts";
import { deleteSupabaseUser } from "../../lib/supabase.ts";
import { BAD_REQUEST_400, CONFLICT_409, HttpError, NOT_FOUND_404 } from "../../middleware/errors.ts";
import { UserDAO, type UserChanges, type UserVO } from "../../tables/users.ts";
import { isNonemptyString, toProfile } from "./index.ts";

/** GET — the profile of the user making the request, even if banned */
export const GET: RequestHandler = async (req, res) => {
    const authId: string = res.locals.userId;
    const user = await Database.asUser(authId, db => UserDAO.findByAuthId(db, authId, true));
    if (!user) throw new HttpError(NOT_FOUND_404, "You have not signed up yet");
    res.json({ user: toMeProfile(user) });
};

/** POST — requests an artist profile without creating one */
export const requestArtist: RequestHandler = async (req, res) => {
    const authId: string = res.locals.userId;
    const user = await Database.asUser(authId, async db => {
        const current = await UserDAO.findByAuthId(db, authId, true);
        if (!current) return null;
        if (current.artistRequestStatus || current.artistRequestDate) {
            throw new HttpError(CONFLICT_409, "Artist request already submitted");
        }
        const requested = await UserDAO.requestArtistByAuthId(db, authId, new Date());
        if (requested) return requested;
        throw new HttpError(CONFLICT_409, "Artist request already submitted");
    });

    if (!user) throw new HttpError(NOT_FOUND_404, "You have not signed up yet");
    res.json({ user: toMeProfile(user) });
};

/** PATCH — changes only the fields sent. A null avatar removes it */
export const PATCH: RequestHandler = async (req, res) => {
    const { name, avatar } = req.body ?? {};
    if (name === undefined && avatar === undefined) throw new HttpError(BAD_REQUEST_400, "Send name and/or avatar");
    if (name !== undefined && !isNonemptyString(name)) throw new HttpError(BAD_REQUEST_400, "name must be non-empty text");
    if (avatar !== undefined && avatar !== null && !isNonemptyString(avatar)) throw new HttpError(BAD_REQUEST_400, "avatar must be non-empty text or null");

    const user = await update(res.locals.userId, { name, profilePic: avatar });
    res.json({ user: toProfile(user) });
};

/** PUT — replaces every editable field. Missing ones are set to null, which the database rejects for the required ones */
export const PUT: RequestHandler = async (req, res) => {
    const { name = null, avatar = null } = req.body ?? {};
    if (name !== null && !isNonemptyString(name)) throw new HttpError(BAD_REQUEST_400, "name must be non-empty text");
    if (avatar !== null && !isNonemptyString(avatar)) throw new HttpError(BAD_REQUEST_400, "avatar must be non-empty text or null");

    const user = await update(res.locals.userId, { name, profilePic: avatar });
    res.json({ user: toProfile(user) });
};

/**
 * DELETE — deletes the profile, everything that depends on it, and the Supabase Auth account.
 * The account is deleted inside the transaction: if that fails, the profile is kept.
 * Without a profile only the Supabase Auth account is deleted, e.g. one Supabase created when
 * logging in with Google or Spotify for the first time, which the frontend discards.
 */
export const DELETE: RequestHandler = async (req, res) => {
    const authId: string = res.locals.userId;
    await Database.asUser(authId, async db => {
        await UserDAO.deleteByAuthId(db, authId);
        await deleteSupabaseUser(authId);
    });
    res.json({ message: "User deleted successfully" });
};

/** Applies the changes to the profile of a user */
async function update(authId: string, changes: UserChanges): Promise<UserVO> {
    const user = await Database.asUser(authId, db => UserDAO.updateByAuthId(db, authId, changes));
    if (!user) throw new HttpError(NOT_FOUND_404, "You have not signed up yet");
    return user;
}

/** Converts a private user row to the profile returned to its owner. */
function toMeProfile(user: UserVO) {
    return {
        ...toProfile(user),
        artistRequest: user.artistRequestStatus ? "accepted" : user.artistRequestDate ? "pending" : null,
    };
}
