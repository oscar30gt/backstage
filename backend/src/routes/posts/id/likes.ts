// /api/posts/:id/likes — the users that like a post.
// Only the artist of the post sees who they are: everyone else, admins included, only gets how many.

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { UserDAO, type UserFilter } from "../../../tables/users.ts";
import { parseIncludeTimestamps, parseLimit, readQuery, toPage } from "../../pagination.ts";
import { findViewer, toRelatedProfile } from "../../users/helpers.ts";
import { findPost } from "../helpers.ts";

/**
 * Users that like the post, one page at a time (limit, after), for the artist of the post,
 * each with when it liked the post if asked for (includeTimestamps).
 * total counts them all, and is the only thing the rest get. Banned users are always hidden, and those
 * that block the artist are shown to it as "User not found". The posts of the artists that block the viewer are not found.
 */
export const GET: RequestHandler<{ id: string }> = async (req, res) => {
    const { limit, after, includeTimestamps } = readQuery(req.query, "limit", "after", "includeTimestamps");
    const pageSize = parseLimit(limit);
    const timestamp = parseIncludeTimestamps(includeTimestamps) ? "likedAt" : null;

    const body = await Database.transaction(async db => {
        const viewer = await findViewer(db, res.locals.userId);
        const post = await findPost(db, req.params.id, false, viewer?.username ?? null);

        const filter: UserFilter = { query: null, likes: post.id };
        const total = await UserDAO.count(db, filter);
        if (viewer?.username !== post.owner) return { total };

        const search = { ...filter, limit: pageSize + 1, after: after?.trim() ?? null, viewer: viewer.username };
        const page = toPage(await UserDAO.search(db, search), pageSize, "username");
        return { likes: page.rows.map(user => toRelatedProfile(user, timestamp)), total, nextCursor: page.nextCursor };
    });
    res.json(body);
};
