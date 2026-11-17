// /api/users/me/blocked — the public profiles of the users blocked by the user making the request.
// To block and unblock one, see /api/users/:username/block.
// Requires authentication (meRouter), and rejects banned users when it reads them (see findMe).

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { UserDAO, type UserFilter } from "../../../tables/users.ts";
import { parseIncludeTimestamps, parseLimit, readQuery, toPage } from "../../pagination.ts";
import { findMe, toRelatedProfile } from "../helpers.ts";

/**
 * Public profiles of the users the user blocks, sorted by username, one page at a time (limit, after),
 * each with when it was blocked if asked for (includeTimestamps). total counts them all.
 * Banned users are hidden.
 */
export const GET: RequestHandler = async (req, res) => {
    const { limit, after, includeTimestamps } = readQuery(req.query, "limit", "after", "includeTimestamps");
    const pageSize = parseLimit(limit);
    const timestamp = parseIncludeTimestamps(includeTimestamps) ? "blockedAt" : null;

    const page = await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        const filter: UserFilter = { query: null, blockedBy: me.username };
        // One user more than asked tells whether there is a next page. Those blocked may block back
        const users = await UserDAO.search(db, { ...filter, limit: pageSize + 1, after: after?.trim() ?? null, viewer: me.username });
        const page = toPage(users, pageSize, "username");
        return { blocked: page.rows.map(user => toRelatedProfile(user, timestamp)), total: await UserDAO.count(db, filter), nextCursor: page.nextCursor };
    });
    res.json(page);
};
