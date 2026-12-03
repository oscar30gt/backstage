import { API, ApiError } from "@/lib/api/endpoints";
import { type UserRes } from "@/lib/api/types";

/**
 * Where the public profiles of `UserCacheProvider` are kept, each loaded once and shared by
 * every page. Static only. Don't import it from outside this folder: it's used through
 * `useUserCache` and the other hooks.
 *
 * Browser only.
 */
export class UserCache {

    /** Each profile asked for, as it loads: `null` when there's no such user (or it's banned). */
    private static profiles = new Map<string, Promise<UserRes | null>>();

    private constructor() { }

    /** See `load` in `UserCacheValue`. */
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

    /** See `store` in `UserCacheValue`. */
    static store(user: UserRes) {
        UserCache.profiles.set(user.username, Promise.resolve(user));
    }
}
