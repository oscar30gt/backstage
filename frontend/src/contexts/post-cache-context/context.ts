"use client";

import { createContext } from "react";

import { type PostCacheValue } from "./types";

/** Shares the `PostCacheValue`, see `PostCacheProvider`. */
export const PostCacheContext = createContext<PostCacheValue | null>(null);
