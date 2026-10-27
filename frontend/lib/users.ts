import { authentication } from "./authentication";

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
    /** 3 to 30 lowercase letters, digits or underscores, see {@link USERNAME_PATTERN}. */
    username: string;
    /** Display name. */
    name: string;
    /** Picture, `null` (the default) for none. */
    avatar?: string | null;
}

/** Thrown when the backend rejects a request. Its message can be shown to the user. */
export class ApiError extends Error {
    name = "ApiError";

    /** @param status HTTP status of the response (400 invalid, 401 not logged in, 409 conflict...). */
    constructor(message: string, readonly status: number) {
        super(message);
    }
}

/** Valid usernames: 3 to 30 lowercase letters, digits or underscores. */
export const USERNAME_PATTERN = /^[a-z0-9_]{3,30}$/;

/**
 * Profiles stored in the backend (the `users` table).
 * Use the {@link users} instance.
 */
export interface Users {
    /**
     * Creates the profile of the logged user. Called once, right after signing up.
     * @throws {ApiError} 400 if a field isn't valid, 409 if the username is taken or the
     * user already has a profile, 401 if nobody is logged in.
     */
    create(profile: NewUserProfile): Promise<UserProfile>;

    /**
     * Profile of the logged user.
     * @returns the profile, or `null` if the user hasn't created it yet.
     * @throws {ApiError} 401 if nobody is logged in.
     */
    me(): Promise<UserProfile | null>;

    /**
     * Public profile of any user. Doesn't need a session.
     * @returns the profile, or `null` if there is no such user (i.e. the username is free).
     */
    get(username: string): Promise<UserProfile | null>;
}

/**
 * Base URL of the backend API, called straight from the browser (the API allows it with CORS).
 * `NEXT_PUBLIC_API_URL` can point it elsewhere, e.g. `http://localhost:3000/api` for a local copy.
 */
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "https://sisinf-backstage-api.vercel.app/api";

/**
 * Sends a request to the backend.
 * @param auth send the session token. Throws a 401 {@link ApiError} if nobody is logged in.
 * @returns the response body, or `null` on 404.
 */
async function request<T>(path: string, { method = "GET", body, auth = false }: {
    method?: "GET" | "POST";
    body?: unknown;
    auth?: boolean;
} = {}): Promise<T | null> {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (auth) {
        const token = await authentication.getSessionToken();
        if (!token) throw new ApiError("You're not logged in", 401);
        headers["Authorization"] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_URL}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.status === 404) return null;

    // Errors come as { "error": "..." }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new ApiError(data.error ?? `Request failed (${response.status})`, response.status);
    return data as T;
}

/** Backend profiles. See {@link Users}. */
export const users: Users = {
    create: async (profile) => {
        const data = await request<{ user: UserProfile }>("/users", {
            method: "POST",
            auth: true,
            body: { username: profile.username, name: profile.name, avatar: profile.avatar ?? null },
        });
        return data.user;
    },

    me: async () => {
        const data = await request<{ user: UserProfile }>("/users/me", { auth: true });
        return data?.user ?? null;
    },

    get: async (username) => {
        const data = await request<{ user: UserProfile }>(`/users/${encodeURIComponent(username)}`);
        return data?.user ?? null;
    },
};
