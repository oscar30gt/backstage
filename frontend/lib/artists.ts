import { ApiError, request } from "./users/api";
import { UserProfile } from "./users/profiles";

/** One page of artists followed by the logged-in user. */
export interface FollowingPage {
    following: UserProfile[];
    total: number;
    /** Username cursor for the next page, or `null` when there are no more pages. */
    nextCursor: string | null;
}

/** Pagination options for the Following list. */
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
