"use client";

import { UserCache } from "./cache";
import { UserCacheContext } from "./context";
import { type UserCacheProviderProps, type UserCacheValue } from "./types";

/** The same on every render, so nothing that reads it renders or loads again. */
const value: UserCacheValue = { load: UserCache.load, store: UserCache.store };

/**
 * Shares the public profiles of other users with every page. Each one is loaded once, so a list
 * showing the same user many times (e.g. the authors of comments) asks for it only once. Used
 * once, in the root layout, around `SessionProvider`, which keeps the logged in user's changes
 * in it.
 *
 * @example
 * <UserCacheProvider><SessionProvider>{children}</SessionProvider></UserCacheProvider>
 */
export function UserCacheProvider({ children }: UserCacheProviderProps) {
    return <UserCacheContext.Provider value={value}>{children}</UserCacheContext.Provider>;
}
