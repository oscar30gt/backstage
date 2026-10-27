import type { RequestHandler } from "express";
import { getSupabaseUser } from "../lib/supabase.ts";
import { HttpError, UNAUTHORIZED_401 } from "./errors.ts";

/**
 * Given a session token defined in the `"authorization"` header, 
 * finds the Supabase Auth user it belongs to and saves it in `res.locals.userId`, 
 * which is available for read by the next handlers.
 */
export const auth: RequestHandler = async (req, res, next) => {
    res.locals.userId = null;

    const header = req.headers.authorization;
    if (header === undefined) return next(); // Anonymous request, which is allowed for some endpoints

    const token = header.match(/^Bearer (.+)$/)?.[1];
    const user = token ? await getSupabaseUser(token) : null;
    if (!user) throw new HttpError(UNAUTHORIZED_401, "Invalid token");

    res.locals.userId = user;
    next();
};

/** 
 * Automatically rejects a request if no valid user is found in `res.locals.userId`.
 * Meant to be used after the auth middleware, which sets up `res.locals.userId`
 */
export const requireAuth: RequestHandler = (_, res, next) => {
    if (res.locals.userId === null) throw new HttpError(UNAUTHORIZED_401, "Missing token");
    next();
};
