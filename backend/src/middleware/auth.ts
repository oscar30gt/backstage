import type { RequestHandler } from "express";
import { Database } from "../lib/database.ts";
import { getSupabaseUser } from "../lib/supabase.ts";
import { UserDAO, type UserVO } from "../tables/users.ts";
import { FORBIDDEN_403, HttpError, UNAUTHORIZED_401 } from "./errors.ts";

// -------- Helpers ---------------------------------------------------------------------

/**
 * Checks the `"authorization"` header for a Supabase session token.
 * @returns the auth id of its account
 * @throws HttpError 401 if the token is missing, invalid or expired
 */
async function authenticate(header: string | undefined): Promise<string> {
    if (header === undefined) throw new HttpError(UNAUTHORIZED_401, "Missing token");
    const token = header.match(/^Bearer (.+)$/)?.[1];
    const authId = token ? await getSupabaseUser(token) : null;
    if (!authId) throw new HttpError(UNAUTHORIZED_401, "Invalid token");
    return authId;
}

/**
 * Rejects banned users, which act as if they were not logged in.
 * @throws HttpError 403 if the user is banned
 */
export function assertNotBanned(user: UserVO): void {
    if (user.isBanned) throw new HttpError(FORBIDDEN_403, "Your account is banned");
}

// ------- Middlewares ------------------------------------------------------------------

/**
 * Authentication middleware. Rejects the request with 401 if the token is missing or invalid.
 * Resolved user ID is saved in `res.locals.userId`.
 * Bans are stored in the database, so the routes check them when they read the user (see `assertNotBanned`).
 *
 * Use this middleware for routes that require the user to be logged in.
 */
export const requireAuth: RequestHandler = async (req, res, next) => {
    res.locals.userId = await authenticate(req.headers.authorization);
    next();
};

/**
 * Optional authentication middleware, for public routes that perform differently for some users.
 * Without token, the request goes on anonymously. With one, it works like `requireAuth`:
 * 401 if it is invalid, and the user ID is saved in `res.locals.userId`.
 */
export const optionalAuth: RequestHandler = async (req, res, next) => {
    const header = req.headers.authorization;
    if (header !== undefined) res.locals.userId = await authenticate(header);
    next();
};

/**
 * Admin middleware. Authenticates like `requireAuth` (401, and the user ID in `res.locals.userId`),
 * then rejects the request with 403 if the user is banned or is not an admin.
 *
 * Use it alone, for routes that only admins can use.
 */
export const requireAdmin: RequestHandler = async (req, res, next) => {
    const authId = await authenticate(req.headers.authorization);
    res.locals.userId = authId;
    const user = await Database.transaction(db => UserDAO.findByAuthId(db, authId, true));
    if (user) assertNotBanned(user);
    if (!user?.isAdmin) throw new HttpError(FORBIDDEN_403, "Only admins can access this endpoint");
    next();
};