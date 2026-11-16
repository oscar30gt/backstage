// /api/users/me/blocked — the public profiles of the users blocked by the user making the request.
// Requires authentication (meRouter).

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { parseLimit, readQuery } from "../../pagination.ts";
import { findMe, listBlocked } from "../helpers.ts";

/**
 * Public profiles of the users blocked by the current user, one page at a time (limit, after).
 */
export const GET: RequestHandler = async (req, res) => {
    const { limit, after } = readQuery(req.query, "limit", "after");
    const pageSize = parseLimit(limit);

    const page = await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        return listBlocked(db, me.username, pageSize, after?.trim() ?? null);
    });
    res.json(page);
};