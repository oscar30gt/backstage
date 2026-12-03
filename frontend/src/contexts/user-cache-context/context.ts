"use client";

import { createContext } from "react";

import { type UserCacheValue } from "./types";

/** Shares the `UserCacheValue`, see `UserCacheProvider`. */
export const UserCacheContext = createContext<UserCacheValue | null>(null);
