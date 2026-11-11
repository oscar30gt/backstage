import { API, ApiError } from "./api/endpoints";
import { type UserRes } from "./api/types";

/**
 * Public profiles of other users, each loaded once and shared by every page (see
 * `useProfile(username)`), so a list showing the same user many times (e.g. the authors of
 * comments) asks for it only once. Static only.
 *
 * Browser only.
 */
export class UserCache {

    /** Each profile asked for, as it loads: `null` when there's no such user (or it's banned). */
    private static profiles = new Map<string, Promise<UserRes | null>>();

    private constructor() { }

    /**
     * The profile of a user, loaded the first time it's asked for. A failure other than a
     * missing user isn't kept, so the next call tries again.
     * @returns the profile, or `null` if there's no such user or it couldn't be loaded.
     */
    static load(username: string): Promise<UserRes | null> {
        const cached = UserCache.profiles.get(username);
        if (cached) return cached;

        const loading = API.getUser(username)
            .then((data) => data.user)
            .catch((e) => {
                if (e instanceof ApiError && e.status === 404) return null;
                console.warn(`Couldn't load the profile of ${username}:`, e);
                UserCache.profiles.delete(username);
                return null;
            });
        UserCache.profiles.set(username, loading);
        return loading;
    }

    /** Keeps a profile the backend just gave, e.g. after it was changed. */
    static store(user: UserRes) {
        UserCache.profiles.set(user.username, Promise.resolve(user));
    }
}
