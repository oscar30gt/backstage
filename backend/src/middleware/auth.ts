import type { RequestHandler } from "express";

/** Auth id of the user every API call acts as, until real authentication exists */
const OSCAR = "00000000-0000-0000-0000-000000000001";

/** TODO: verify the token with Supabase Auth and return the uuid it belongs to */
async function resolveUserId(token: string): Promise<string> {
    return OSCAR;
}

/** Requires a token (Bearer header, ?token= or body) and sets res.locals.userId */
export const auth: RequestHandler = async (req, res, next) => {
    const token = req.headers.authorization?.replace(/^Bearer /, "") ?? req.query.token ?? req.body?.token;
    if (typeof token !== "string" || !token) {
        res.status(401).json({ error: "Missing token" });
        return;
    }
    res.locals.userId = await resolveUserId(token);
    next();
};
