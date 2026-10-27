import { ApiError, request } from "./api";
import { Authentication } from "./authentication";

/** Public profile of a user, as the backend returns it. */
export interface UserProfile {
    /** Unique handle. It can't be changed. */
    username: string;
    /** Display name. */
    name: string;
    /** Picture, or `null` if there is none. */
    avatar: string | null;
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
