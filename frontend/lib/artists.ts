import { ApiError, request } from "./users/api";

/** Artist profile fields returned by the artists API. */
export interface Artist {
    /** Artist's unique handle. */
    username: string;
    /** Artist biography, or `null` when it is not set. */
    biography: string | null;
    /** Artist genre tags. */
    genres: string[];
    /** Artist city, or `null` when it is not set. */
    city: string | null;
    /** Number of followers, excluding banned users. */
    followers: number;
}

/** One page of artists followed by the logged-in user. */
export interface FollowingPage {
    following: Artist[];
    total: number;
    /** Username cursor for the next page, or `null` when there are no more pages. */
    nextCursor: string | null;
}

/** Pagination options for the following list. */
export interface FollowingOptions {
    /** Maximum number of artists to return. */
    limit?: number;
    /** Return artists after this username. */
    after?: string | null;
}

/**
 * Artist-related API operations.
 * Static only: it keeps no state.
 */
export class Artists {

    private constructor() { }

    /**
     * Gets one page of artists followed by the logged-in user.
     * @throws {ApiError} 401 if nobody is logged in, 403 if the account is banned,
     * 404 if the user has not signed up.
     */
    static async getFollowing({ limit = 20, after = null }: FollowingOptions = {}): Promise<FollowingPage> {
        const params = new URLSearchParams({ limit: String(limit) });
        if (after) params.set("after", after);

        const data = await request<FollowingPage>(`/users/me/following?${params}`, { auth: true });
        if (!data) throw new ApiError("You have not signed up yet", 404);
        return data;
    }
}
