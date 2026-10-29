import type { RequestHandler } from "express";
import { getSupabaseUser } from "../lib/supabase.ts";
import { HttpError, UNAUTHORIZED_401 } from "./errors.ts";

/**
 * Authentication middleware. Checks the `"authorization"` header for a 
 * Supabase session token. Resolved user ID is saved in `res.locals.userId`.
 * Rejects the request with 401 if the token is missing or invalid.
 * 
 * Use this middleware for routes that require the user to be logged in.
 */
export const requireAuth: RequestHandler = async (req, res, next) => {
    const header = req.headers.authorization;
    if (header === undefined) throw new HttpError(UNAUTHORIZED_401, "Missing token");

    const token = header.match(/^Bearer (.+)$/)?.[1];
    const user = token ? await getSupabaseUser(token) : null;
    if (!user) throw new HttpError(UNAUTHORIZED_401, "Invalid token");

    res.locals.userId = user;
    next();
};
