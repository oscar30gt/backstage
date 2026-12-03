"use client";

import { PostCache } from "./cache";
import { PostCacheContext } from "./context";
import { type PostCacheProviderProps, type PostCacheValue } from "./types";

/** The same on every render, so nothing that reads it renders or loads again. */
const value: PostCacheValue = { load: PostCache.load, store: PostCache.store };

/**
 * Shares posts with every page. Each one is loaded once, so a list showing the same post many
 * times (e.g. the dates of a tour in the search) asks for it only once. Used once, in the root
 * layout.
 *
 * @example
 * <body><PostCacheProvider>{children}</PostCacheProvider></body>
 */
export function PostCacheProvider({ children }: PostCacheProviderProps) {
    return <PostCacheContext.Provider value={value}>{children}</PostCacheContext.Provider>;
}
