import { type ReactNode } from "react";

import { type UserRes } from "@/lib/api/types";

/**
 * The public profiles shared by `UserCacheProvider`. Its functions never change, so they're safe
 * as dependencies of an effect. Browser only.
 */
export interface UserCacheValue {

    /**
     * The profile of a user, loaded the first time it's asked for. A failure other than a
     * missing user isn't kept, so the next call tries again.
     *
     * @returns the profile, or `null` if there's no such user or it couldn't be loaded.
     */
    load: (username: string) => Promise<UserRes | null>;

    /**
     * Keeps a profile the backend just gave, e.g. after it was changed.
     */
    store: (user: UserRes) => void;
}

/**
 * Props for the `UserCacheProvider` component.
 */
export interface UserCacheProviderProps {

    /**
     * What can read the profiles.
     */
    children: ReactNode;
}
