// The logged user's account, for what takes the backend and Supabase together.

import { API, ApiError } from "./api/endpoints";
import type { AccountRes, SignUpBody, UserRes } from "./api/types";
import { Authentication } from "./supabase/authentication";
import { ImageStorage } from "./supabase/images";
import { ImageError, toWebp } from "./webp";

// ---- Helpers ----

/** HTTP status of the backend for a banned account: it acts as if it was not logged in. */
const BANNED = 403;

/** HTTP status of `/me` endpoints for a user that has not signed up yet. */
const NOT_SIGNED_UP = 404;

/** Width and height of profile pictures, in pixels. Smaller pictures keep their size. */
const AVATAR_SIZE = 300;

/** Ends the session on this device, only warning if it fails. */
async function logOutQuietly() {
    await Authentication.logOut().catch((e) => console.warn("Couldn't clear the session:", e));
}

/** Whether the URL points to a file in this browser (`blob:` from `ImagePicker`, or `data:`). */
const isLocal = (url: string) => url.startsWith("blob:") || url.startsWith("data:");

/**
 * Makes a profile picture ready to save: a local one (see `isLocal`) is converted to a square
 * WebP of up to `AVATAR_SIZE` and uploaded, and its URL returned. Any other URL (e.g. a Google
 * picture) is returned as it is.
 * @throws {ImageError} if the file isn't a picture, or was freed (e.g. replaced by a later pick).
 * @throws {Error} if Storage rejects the upload (see `ImageStorage.upload`).
 */
async function uploadAvatar(picture: string): Promise<string> {
    if (!isLocal(picture)) return picture;

    let file: Blob;
    try {
        file = await (await fetch(picture)).blob();
    } catch {
        throw new ImageError("The picture is no longer available, pick it again");
    }
    return ImageStorage.upload(await toWebp(file, { width: AVATAR_SIZE, height: AVATAR_SIZE }));
}

/**
 * Deletes a picture that's no longer used, if it's in `ImageStorage`. Whatever needed it is
 * already saved by then, so failing here isn't an error for the caller.
 */
async function removeQuietly(url: string | null) {
    if (!url) return;
    await ImageStorage.remove(url).catch((e) => console.error("A picture no longer used couldn't be deleted:", e));
}

// ---- Account ----

/**
 * The logged user's account, for what takes more than one call: several backend endpoints, or
 * the backend together with Supabase Auth (the session) and Storage (the pictures), done
 * together so neither is left half changed. Single requests go straight through `API`.
 * Static only: it keeps no state.
 *
 * Browser only.
 */
export class Account {

    /** Valid usernames to sign up with: 3 to 30 lowercase letters, digits or underscores. */
    static readonly USERNAME_PATTERN = /^[a-z0-9_]{3,30}$/;

    private constructor() { }

    /**
     * Account of the logged user. A banned account can't use the app, so its session is
     * closed here before throwing.
     * @returns the account, or `null` if the user hasn't created its profile yet.
     * @throws {ApiError} 401 if nobody is logged in, 403 if the account is banned (its
     * message, "Your account is banned", can be shown).
     */
    static async load(): Promise<AccountRes | null> {
        try {
            return (await API.getMyProfile()).user;
        } catch (e) {
            if (!(e instanceof ApiError)) throw e;
            if (e.status === NOT_SIGNED_UP) return null;
            if (e.status === BANNED) await logOutQuietly();
            throw e;
        }
    }

    /**
     * Account of the session Supabase kept open, for pages that load it (home, profiles...).
     * Without a session there's no request. A session without a profile (someone who left
     * halfway through signing up), that the backend rejects, or of a banned account is closed
     * here, so logging in again takes them back to the profile screens (or says they're banned).
     * Don't use it while signing up: there the profile doesn't exist yet on purpose.
     * @returns the account, or `null` if logged out (or just logged out here).
     */
    static async current(): Promise<AccountRes | null> {
        if (!await Authentication.getSessionToken()) return null;

        try {
            const account = await Account.load();
            if (!account) await Authentication.logOut();
            return account;
        } catch (e) {
            if (!(e instanceof ApiError && (e.status === 401 || e.status === BANNED))) throw e;
            // load() already closed the session of a banned account
            if (e.status === 401) await Authentication.logOut();
            return null;
        }
    }

    /**
     * Creates the profile of the logged user, right after signing up. A local picture (e.g. from
     * `ImagePicker`) is uploaded first as a square WebP; any other URL is saved as it is.
     * If the profile can't be created, the upload is deleted.
     * @returns the public profile of the new user.
     * @throws {ImageError} if the file isn't a picture.
     * @throws {ApiError} if the profile couldn't be created (see `API.signUp`).
     */
    static async create(profile: SignUpBody): Promise<UserRes> {
        const avatarUrl = profile.avatarUrl ? await uploadAvatar(profile.avatarUrl) : null;
        try {
            return (await API.signUp({ ...profile, avatarUrl })).user;
        } catch (e) {
            // Uploaded here but not saved: nobody uses it
            if (avatarUrl !== profile.avatarUrl) await removeQuietly(avatarUrl);
            throw e;
        }
    }

    /**
     * Sets the picture of the logged user, or removes it with `null`, and once saved deletes the
     * previous one. A local picture (e.g. from `ImagePicker`) is uploaded first as a square WebP;
     * any other URL is saved as it is. If saving fails, the new upload is deleted and the
     * previous picture is kept.
     * @param previous the picture it replaces, `null` if there was none.
     * @returns the account with the new picture.
     * @throws {ImageError} if the file isn't a picture.
     * @throws {ApiError} if the profile couldn't be saved (see `API.editMyProfile`).
     */
    static async setAvatar(picture: string | null, previous: string | null): Promise<AccountRes> {
        const url = picture && await uploadAvatar(picture);

        let account: AccountRes;
        try {
            account = (await API.editMyProfile({ avatarUrl: url })).user;
        } catch (e) {
            // Uploaded here but not saved: nobody uses it
            if (url !== picture) await removeQuietly(url);
            throw e;
        }

        if (previous !== url) await removeQuietly(previous);
        return account;
    }

    /**
     * Deletes the logged user's profile for good, everything that depends on it, and all their
     * pictures. Then logs out on this device. The login account is kept: logging in with it
     * again leads to signing up again.
     * The pictures go only once the profile is deleted, so a failed attempt keeps them; failing
     * to delete them isn't an error for the caller.
     * @throws {ApiError} 401 if nobody is logged in, 403 if the account is banned, 404 if it has
     * no profile.
     */
    static async delete(): Promise<void> {
        await API.deleteMyProfile();
        await ImageStorage.removeAll().catch((e) => console.error("Pictures couldn't be deleted:", e));
        // Without a profile the session can't use the app
        await logOutQuietly();
    }
}
