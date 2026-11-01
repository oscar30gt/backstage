// /api/users/me/following — the artists followed by the user making the request.
// To follow and unfollow one, see /api/artists/:username/follow.
// Requires authentication (meRouter), and rejects banned users when it reads them (see findMe).

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { ArtistDAO, type ArtistFilter } from "../../../tables/artists.ts";
import { parseLimit, readQuery, toPage } from "../../pagination.ts";
import { findMe } from "../helpers.ts";

/**
 * Artists the user follows, one page at a time (limit, after). total counts them all.
 * Banned artists are hidden.
 */
export const GET: RequestHandler = async (req, res) => {
    const { limit, after } = readQuery(req.query, "limit", "after");
    const pageSize = parseLimit(limit);

    const [artists, total] = await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        const filter: ArtistFilter = { query: null, genres: null, followedBy: me.username };
        const artists = await ArtistDAO.search(db, { ...filter, limit: pageSize + 1, after: after?.trim() ?? null });
        return [artists, await ArtistDAO.count(db, filter)] as const;
    });

    const page = toPage(artists, pageSize, "username");
    res.json({ following: page.rows, total, nextCursor: page.nextCursor });
};
