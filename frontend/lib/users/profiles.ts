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
    avatarUrl: string | null;
}

/** Profile of the logged user, as `/api/users/me` returns it: the public profile, its role and its settings. */
export interface UserAccount extends UserProfile {
    /** Whether the user is an admin. */
    isAdmin: boolean;
    /** Settings saved by the frontend, a JSON object of up to 4 KB. */
    settings: Record<string, unknown>;
}

/** Request of the logged user to become an artist, as `/api/users/me/artist-request` returns it. */
export interface ArtistRequest {
    /** When it was made (ISO date), or `null` if there is no request. */
    creationDate: string | null;
    /** `"pending"` while an admin reviews it, `"rejected"`, or `null` if there is none. */
    status: "pending" | "rejected" | null;
}

/** Data to create a profile. */
export interface NewUserProfile {
    /** 3 to 30 lowercase letters, digits or underscores, see `Profiles.USERNAME_PATTERN`. */
    username: string;
    /** Display name. */
    name: string;
    /** Picture, `null` (the default) for none. */
    avatarUrl?: string | null;
}

/** Changes for `Profiles.update`. Missing fields stay as they are. */
export interface ProfileChanges {
    /** New display name. */
    name?: string;
    /** New picture URL, saved as it is, or `null` to remove it. For a local picture, use `Profiles.setAvatar`. */
    avatarUrl?: string | null;
}

/** How the backend wraps a single profile. */
type ProfileResponse = { user: UserProfile };

/** How the backend wraps the profile of the logged user. */
type AccountResponse = { user: UserAccount };

/** HTTP status of the backend for a banned account: it acts as if it was not logged in. */
const BANNED = 403;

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
            body: { username: profile.username, name: profile.name, avatarUrl: profile.avatarUrl ?? null },
        });
        return data.user;
    }

    /**
     * Changes the profile of the logged user. Only the fields sent are changed.
     * @returns the profile as saved.
     * @throws {ApiError} 400 if a field isn't valid, 401 if nobody is logged in,
     * 403 if the account is banned, 404 if the user has no profile yet.
     */
    static async update(changes: ProfileChanges): Promise<UserAccount> {
        const data = await request<AccountResponse>("/users/me", { method: "PATCH", auth: true, body: changes });
        if (!data) throw new ApiError("You have not signed up yet", 404);
        return data.user;
    }

    /**
     * Artist request of the logged user. Accepted requests are cleared, so an artist has none.
     * @throws {ApiError} 401 if nobody is logged in, 403 if the account is banned,
     * 404 if the user has no profile yet.
     */
    static async getArtistRequest(): Promise<ArtistRequest> {
        const data = await request<{ artistRequest: ArtistRequest }>("/users/me/artist-request", { auth: true });
        if (!data) throw new ApiError("You have not signed up yet", 404);
        return data.artistRequest;
    }

    /**
     * Asks admins for an artist profile: makes a pending request. The user becomes an artist
     * only once an admin accepts it. A rejected request must be deleted before asking again.
     * @throws {ApiError} 409 if the user is already an artist or already has a request,
     * 401 if nobody is logged in, 403 if the account is banned.
     */
    static async requestArtist(): Promise<void> {
        await request<void>("/users/me/artist-request", { method: "POST", auth: true });
    }

    /**
     * Deletes the artist request of the logged user, pending or rejected, so they can ask again.
     * @throws {ApiError} 409 if there is no request, 401 if nobody is logged in,
     * 403 if the account is banned.
     */
    static async deleteArtistRequest(): Promise<void> {
        await request<void>("/users/me/artist-request", { method: "DELETE", auth: true });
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
            profile = await Profiles.update({ avatarUrl: url });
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
        const profile = await Profiles.update({ avatarUrl: null });
        await Profiles.deleteOldAvatars(null);
        return profile;
    }

    /**
     * Deletes the logged user's account for good: their profile and everything that depends on
     * it, the login account itself, and their pictures. Then logs out on this device.
     * The pictures go only once the account is deleted, so a failed attempt keeps them. The
     * session's token is still valid for a while, which lets Storage accept it; failing to
     * delete them isn't an error for the caller.
     * @throws {ApiError} 401 if nobody is logged in, 403 if the account is banned.
     */
    static async deleteAccount(): Promise<void> {
        await request<void>("/users/me", { method: "DELETE", auth: true });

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
            await request<void>("/users/me", { method: "DELETE", auth: true });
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
     * Profile of the logged user. A banned account can't use the app, so its session is
     * closed here before throwing.
     * @returns the profile, or `null` if the user hasn't created it yet.
     * @throws {ApiError} 401 if nobody is logged in, 403 if the account is banned (its
     * message, "Your account is banned", can be shown).
     */
    static async me(): Promise<UserAccount | null> {
        try {
            const data = await request<AccountResponse>("/users/me", { auth: true });
            return data?.user ?? null;
        } catch (e) {
            if (e instanceof ApiError && e.status === BANNED) {
                await Authentication.logOut().catch((e) => console.warn("Couldn't clear the session:", e));
            }
            throw e;
        }
    }

    /**
     * Profile of the session Supabase kept open, for pages that load it (home, profiles...).
     * Without a session there's no request. A session without a profile (someone who left
     * halfway through signing up), that the backend rejects, or of a banned account is closed
     * here, so logging in again takes them back to the profile screens (or says they're banned).
     * Don't use it while signing up: there the profile doesn't exist yet on purpose.
     * @returns the profile, or `null` if logged out (or just logged out here).
     */
    static async current(): Promise<UserAccount | null> {
        if (!await Authentication.getSessionToken()) return null;

        try {
            const profile = await Profiles.me();
            if (!profile) await Authentication.logOut();
            return profile;
        } catch (e) {
            if (!(e instanceof ApiError && (e.status === 401 || e.status === BANNED))) throw e;
            // me() already closed the session of a banned account
            if (e.status === 401) await Authentication.logOut();
            return null;
        }
    }

    /**
     * Public profile of any user. Doesn't need a session.
     * @returns the profile, or `null` if there is no such user or it is banned. To know whether
     * a username is free, use `isUsernameAvailable`: banned users still have theirs.
     */
    static async get(username: string): Promise<UserProfile | null> {
        const data = await request<ProfileResponse>(`/users/${encodeURIComponent(username)}`);
        return data?.user ?? null;
    }

    /**
     * Whether a username can be used to sign up: nobody has it, banned users included.
     * Doesn't need a session.
     * @throws {ApiError} 400 if it isn't valid (see `USERNAME_PATTERN`).
     */
    static async isUsernameAvailable(username: string): Promise<boolean> {
        const data = await request<{ available: boolean }>(`/users/${encodeURIComponent(username)}/username-available`);
        return data?.available ?? false;
    }

    /**
     * Reports a user to the admins. Each user can report each other user once.
     * @param reason why it's reported, 1 to 1000 characters.
     * @throws {ApiError} 400 if the reason isn't valid or the user reports itself, 401 if nobody is
     * logged in, 403 if the account is banned, 404 if there is no such user (or it is banned),
     * 409 if the user was already reported by this one.
     */
    static async report(username: string, reason: string): Promise<void> {
        const data = await request<unknown>(`/users/${encodeURIComponent(username)}/report`, {
            method: "POST",
            auth: true,
            body: { reason },
        });
        // request() answers 404 with null instead of throwing
        if (!data) throw new ApiError("User not found", 404);
    }
}
