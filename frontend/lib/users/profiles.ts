import { ApiError, request } from "./api";
import { Authentication } from "./authentication";
import { Avatars } from "./avatars";

/** Public profile of a user, as the backend returns it. */
export interface UserProfile {
    /** Unique handle. It can't be changed. */
    username: string;
    /** Display name. */
    name: string;
    /** Picture, or `null` if there is none. */
    avatar: string | null;
    /** Artist application state, only returned for the logged-in user's profile. */
    artistRequest?: "pending" | "accepted" | null;
}

/** Data to create a profile. */
export interface NewUserProfile {
    /** 3 to 30 lowercase letters, digits or underscores, see `Profiles.USERNAME_PATTERN`. */
    username: string;
    /** Display name. */
    name: string;
    /** Picture, `null` (the default) for none. */
    avatar?: string | null;
}

/** Changes for `Profiles.update`. Missing fields stay as they are. */
export interface ProfileChanges {
    /** New display name. */
    name?: string;
    /** New picture URL, saved as it is, or `null` to remove it. For a local picture, use `Profiles.setAvatar`. */
    avatar?: string | null;
}

/** How the backend wraps a single profile. */
type ProfileResponse = { user: UserProfile };

/**
 * Profiles stored in the backend (the `users` table, `/api/users`).
 * Static only: it keeps no state.
 */
export class Profiles {

    /** Valid usernames: 3 to 30 lowercase letters, digits or underscores. */
    static readonly USERNAME_PATTERN = /^[a-z0-9_]{3,30}$/;

    private constructor() { }

    /**
     * Creates the profile of the logged user. Called once, right after signing up.
     * @throws {ApiError} 400 if a field isn't valid, 409 if the username is taken or the
     * user already has a profile, 401 if nobody is logged in.
     */
    static async create(profile: NewUserProfile): Promise<UserProfile> {
        const data = await request<ProfileResponse>("/users", {
            method: "POST",
            auth: true,
            body: { username: profile.username, name: profile.name, avatar: profile.avatar ?? null },
        });
        return data.user;
    }

    /**
     * Changes the profile of the logged user. Only the fields sent are changed.
     * @returns the profile as saved.
     * @throws {ApiError} 400 if a field isn't valid, 401 if nobody is logged in,
     * 404 if the user has no profile yet.
     */
    static async update(changes: ProfileChanges): Promise<UserProfile> {
        const data = await request<ProfileResponse>("/users/me", { method: "PATCH", auth: true, body: changes });
        if (!data) throw new ApiError("You have not signed up yet", 404);
        return data.user;
    }

    /**
     * Requests an artist profile. This only records the request; an administrator must
     * accept it later before the user becomes an artist.
     */
    static async requestArtist(): Promise<UserProfile> {
        const data = await request<ProfileResponse>("/users/me/artist-request", {
            method: "POST",
            auth: true,
        });
        if (!data) throw new ApiError("You have not signed up yet", 404);
        return data.user;
    }

    /**
     * Sets a new picture for the logged user and, once saved, deletes the old one.
     * A local URL (e.g. from `ImagePicker`) is uploaded first as a 300×300 WebP, and its
     * Supabase URL is saved; any other URL is saved as it is (see `Avatars.ensureUploaded`).
     * If saving fails, the new upload is deleted and the old picture is kept.
     * @returns the profile with the new picture.
     * @throws {ImageError} if the file isn't a picture.
     * @throws {ApiError} if the profile couldn't be saved (see `update`).
     */
    static async setAvatar(picture: string): Promise<UserProfile> {
        const url = await Avatars.ensureUploaded(picture);

        let profile: UserProfile;
        try {
            profile = await Profiles.update({ avatar: url });
        } catch (e) {
            // Uploaded here but not saved: nobody uses it
            if (url !== picture) await Avatars.remove(url).catch(() => { });
            throw e;
        }

        await Profiles.deleteOldAvatars(url);
        return profile;
    }

    /**
     * Removes the picture of the logged user, leaving none, and deletes its file.
     * @returns the profile without picture.
     * @throws {ApiError} if the profile couldn't be saved (see `update`).
     */
    static async removeAvatar(): Promise<UserProfile> {
        const profile = await Profiles.update({ avatar: null });
        await Profiles.deleteOldAvatars(null);
        return profile;
    }

    /**
     * Deletes the logged user's account for good: their profile and everything that depends on
     * it, the login account itself, and their pictures. Then logs out on this device.
     * The pictures go only once the account is deleted, so a failed attempt keeps them. The
     * session's token is still valid for a while, which lets Storage accept it; failing to
     * delete them isn't an error for the caller.
     * @throws {ApiError} 401 if nobody is logged in.
     */
    static async deleteAccount(): Promise<void> {
        await request<{ message: string }>("/users/me", { method: "DELETE", auth: true });

        await Profiles.deleteOldAvatars(null);

        // The account no longer exists: only the session saved in this browser is left
        await Authentication.logOut().catch((e) => console.warn("Couldn't clear the session:", e));
    }

    /**
     * Deletes the login account of a user that has no profile, then logs out on this device
     * (even if deleting fails). For the accounts Supabase creates by itself when someone logs
     * in with Google or Spotify for the first time, which must only exist when signing up.
     * Only for users without a profile: the backend would delete the profile too.
     * @throws {ApiError} if the backend couldn't delete it.
     */
    static async discardWithoutProfile(): Promise<void> {
        try {
            await request<{ message: string }>("/users/me", { method: "DELETE", auth: true });
        } finally {
            await Authentication.logOut().catch((e) => console.warn("Couldn't clear the session:", e));
        }
    }

    /**
     * Deletes the user's stored pictures except `keep`. The profile is already saved by then,
     * so failing here isn't an error for the caller: the leftovers go on the next change.
     */
    private static async deleteOldAvatars(keep: string | null) {
        try {
            await Avatars.removeAllExcept(keep);
        } catch (e) {
            console.error("Old pictures couldn't be deleted:", e);
        }
    }

    /**
     * Profile of the logged user.
     * @returns the profile, or `null` if the user hasn't created it yet.
     * @throws {ApiError} 401 if nobody is logged in.
     */
    static async me(): Promise<UserProfile | null> {
        const data = await request<ProfileResponse>("/users/me", { auth: true });
        return data?.user ?? null;
    }

    /**
     * Profile of the session Supabase kept open, for pages that load it (home, profiles...).
     * Without a session there's no request. A session without a profile (someone who left
     * halfway through signing up) or that the backend rejects is closed here, so logging in
     * again takes them back to the profile screens.
     * Don't use it while signing up: there the profile doesn't exist yet on purpose.
     * @returns the profile, or `null` if logged out (or just logged out here).
     */
    static async current(): Promise<UserProfile | null> {
        if (!await Authentication.getSessionToken()) return null;

        try {
            const profile = await Profiles.me();
            if (!profile) await Authentication.logOut();
            return profile;
        } catch (e) {
            if (!(e instanceof ApiError && e.status === 401)) throw e;
            await Authentication.logOut();
            return null;
        }
    }

    /**
     * Public profile of any user. Doesn't need a session.
     * @returns the profile, or `null` if there is no such user (i.e. the username is free).
     */
    static async get(username: string): Promise<UserProfile | null> {
        const data = await request<ProfileResponse>(`/users/${encodeURIComponent(username)}`);
        return data?.user ?? null;
    }
}
