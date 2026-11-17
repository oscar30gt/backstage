// /api/artists/me/followers — the users that follow the artist making the request.
// Only the artist sees who they are: everyone else gets how many from the artist profile (/api/artists/:username).
// Requires authentication (artistsRouter), and rejects banned users when it reads them (see findMe).

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { HttpError, NOT_FOUND_404 } from "../../../middleware/errors.ts";
import { ArtistDAO } from "../../../tables/artists.ts";
import { UserDAO, type UserFilter } from "../../../tables/users.ts";
import { parseIncludeTimestamps, parseLimit, readQuery, toPage } from "../../pagination.ts";
import { findMe, toRelatedProfile } from "../../users/helpers.ts";
import { NOT_AN_ARTIST } from "./index.ts";

/**
 * Public profiles of the followers of the artist, sorted by username, one page at a time (limit, after),
 * each with when it followed the artist if asked for (includeTimestamps). total counts them all.
 * Banned followers are hidden, and those that block the artist are shown as "User not found".
 */
export const GET: RequestHandler = async (req, res) => {
    const { limit, after, includeTimestamps } = readQuery(req.query, "limit", "after", "includeTimestamps");
    const pageSize = parseLimit(limit);
    const timestamp = parseIncludeTimestamps(includeTimestamps) ? "followedAt" : null;

    const body = await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        if (!await ArtistDAO.exists(db, me.username)) throw new HttpError(NOT_FOUND_404, NOT_AN_ARTIST);

        // One follower more than asked tells whether there is a next page
        const filter: UserFilter = { query: null, follows: me.username };
        const search = { ...filter, limit: pageSize + 1, after: after?.trim() ?? null, viewer: me.username };
        const page = toPage(await UserDAO.search(db, search), pageSize, "username");
        return { followers: page.rows.map(user => toRelatedProfile(user, timestamp)), total: await UserDAO.count(db, filter), nextCursor: page.nextCursor };
    });
    res.json(body);
};
