// /api/artists/:username/followers — the users that follow an artist.
// Only the artist sees who they are: everyone else, admins included, only gets how many.

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { UserDAO, type UserFilter } from "../../../tables/users.ts";
import { parseLimit, readQuery, toPage } from "../../pagination.ts";
import { toProfile } from "../../users/helpers.ts";
import { findArtist } from "../helpers.ts";

/**
 * Followers of the artist, one page at a time (limit, after), for the artist itself.
 * total counts them all, and is the only thing the rest get. Banned followers are always hidden.
 */
export const GET: RequestHandler<{ username: string }> = async (req, res) => {
    const { limit, after } = readQuery(req.query, "limit", "after");
    const pageSize = parseLimit(limit);

    const body = await Database.transaction(async db => {
        // Banned viewers are not found: they act as if they were not logged in
        const authId: string | undefined = res.locals.userId;
        const viewer = authId === undefined ? null : await UserDAO.findByAuthId(db, authId);
        const artist = await findArtist(db, req.params.username, viewer?.isAdmin ?? false);

        const filter: UserFilter = { query: null, follows: artist.username };
        const total = await UserDAO.count(db, filter);
        if (viewer?.username !== artist.username) return { total };

        const page = toPage(await UserDAO.search(db, { ...filter, limit: pageSize + 1, after: after?.trim() ?? null }), pageSize, "username");
        return { followers: page.rows.map(toProfile), total, nextCursor: page.nextCursor };
    });
    res.json(body);
};
