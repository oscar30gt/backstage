import type { RequestHandler } from "express";
import { Database } from "../persistence/database.ts";
import { getSupabaseUser } from "../lib/supabase.ts";
import { UserDAO, type UserVO } from "../persistence/tables/users.ts";
import { FORBIDDEN_403, HttpError, NOT_FOUND_404, UNAUTHORIZED_401 } from "./errors.ts";


// -------- Helpers ----------------------------------------------------------------------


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
 * The user of the account that owns the token of the `"authorization"` header.
 * @param includeBanned whether banned users are found too
 * @returns the user, or null if the account has not signed up yet (or is banned, without includeBanned)
 * @throws HttpError 401 if the token is missing, invalid or expired
 */
async function findAccount(header: string | undefined, includeBanned: boolean): Promise<UserVO | null> {
    const authId = await authenticate(header);
    return Database.transaction(t => UserDAO.findByAuthId(t, authId, includeBanned));
}

/**
 * Rejects banned users, which act as if they were not logged in.
 * @throws HttpError 403 if the user is banned
 */
function assertNotBanned(user: UserVO): void {
    if (user.isBanned) throw new HttpError(FORBIDDEN_403, "Your account is banned");
}


// -------- Middlewares ------------------------------------------------------------------


/**
 * Token middleware, for the sign up: the only route used by accounts that have no user yet.
 * Rejects the request with 401 if the token is missing or invalid, and saves the auth id of its account
 * in `res.locals.authId`.
 */
export const requireToken: RequestHandler = async (req, res, next) => {
    res.locals.authId = await authenticate(req.headers.authorization);
    next();
};

/**
 * Authentication middleware, for routes that require the user to be logged in.
 * Rejects the request with 401 if the token is missing or invalid, 404 if its account has not signed up yet,
 * and 403 if the user is banned.
 * Saves the username of the user in `res.locals.username`, and whether it is an admin in `res.locals.isAdmin`.
 */
export const requireAuth: RequestHandler = async (req, res, next) => {
    const user = await findAccount(req.headers.authorization, true);
    if (!user) throw new HttpError(NOT_FOUND_404, "You have not signed up yet");
    assertNotBanned(user);
    res.locals.username = user.username;
    res.locals.isAdmin = user.isAdmin;
    next();
};

/**
 * Optional authentication middleware, for public routes that perform differently for some users.
 * Rejects the request with 401 if a token is sent and it is invalid.
 * Saves the username of the user in `res.locals.username`, and whether it is an admin in `res.locals.isAdmin`.
 * Without token, or if its account has not signed up yet or is banned, the request goes on anonymously:
 * the username is null and isAdmin false.
 */
export const optionalAuth: RequestHandler = async (req, res, next) => {
    const header = req.headers.authorization;
    const user = header === undefined ? null : await findAccount(header, false);
    res.locals.username = user?.username ?? null;
    res.locals.isAdmin = user?.isAdmin ?? false;
    next();
};

/**
 * Admin middleware, for routes that only admins can use. Use it alone.
 * Rejects the request with 401 if the token is missing or invalid, and 403 if the user is banned,
 * is not an admin or has not signed up yet.
 * Saves the username of the user in `res.locals.username`, and `res.locals.isAdmin` as true.
 */
export const requireAdmin: RequestHandler = async (req, res, next) => {
    const user = await findAccount(req.headers.authorization, true);
    if (user) assertNotBanned(user);
    if (!user?.isAdmin) throw new HttpError(FORBIDDEN_403, "Only admins can access this endpoint");
    res.locals.username = user.username;
    res.locals.isAdmin = true;
    next();
};
