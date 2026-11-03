// /api/users/me/following — the public profiles of the artists followed by the user making the request.
// Their artist profiles are read from /api/artists/:username. To follow and unfollow one, see /api/artists/:username/follow.
// Requires authentication (meRouter), and rejects banned users when it reads them (see findMe).

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { UserDAO, type UserFilter } from "../../../tables/users.ts";
import { parseLimit, readQuery, toPage } from "../../pagination.ts";
import { findMe, toProfile } from "../helpers.ts";

/**
 * Public profiles of the artists the user follows, one page at a time (limit, after). total counts them all.
 * Banned artists are hidden.
 */
export const GET: RequestHandler = async (req, res) => {
    const { limit, after } = readQuery(req.query, "limit", "after");
    const pageSize = parseLimit(limit);

    const [users, total] = await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        const filter: UserFilter = { query: null, followedBy: me.username };
        const users = await UserDAO.search(db, { ...filter, limit: pageSize + 1, after: after?.trim() ?? null });
        return [users, await UserDAO.count(db, filter)] as const;
    });

    const page = toPage(users, pageSize, "username");
    res.json({ following: page.rows.map(toProfile), total, nextCursor: page.nextCursor });
};
