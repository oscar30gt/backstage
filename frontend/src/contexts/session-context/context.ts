"use client";

import { createContext } from "react";

import { type Session } from "./types";

/** Shares the `Session`, see `SessionProvider`. */
export const SessionContext = createContext<Session | null>(null);
