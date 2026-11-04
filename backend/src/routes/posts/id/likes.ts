// /api/posts/:id/likes — the users that like a post.
// Only the artist of the post sees who they are: everyone else, admins included, only gets how many.

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { UserDAO, type UserFilter } from "../../../tables/users.ts";
import { parseLimit, readQuery, toPage } from "../../pagination.ts";
import { findViewer, toProfile } from "../../users/helpers.ts";
import { findPost } from "../helpers.ts";

/**
 * Users that like the post, one page at a time (limit, after), for the artist of the post.
 * total counts them all, and is the only thing the rest get. Banned users are always hidden.
 */
export const GET: RequestHandler<{ id: string }> = async (req, res) => {
    const { limit, after } = readQuery(req.query, "limit", "after");
    const pageSize = parseLimit(limit);

    const body = await Database.transaction(async db => {
        const viewer = await findViewer(db, res.locals.userId);
        const post = await findPost(db, req.params.id);

        const filter: UserFilter = { query: null, likes: post.id };
        const total = await UserDAO.count(db, filter);
        if (viewer?.username !== post.owner) return { total };

        const page = toPage(await UserDAO.search(db, { ...filter, limit: pageSize + 1, after: after?.trim() ?? null }), pageSize, "username");
        return { likes: page.rows.map(toProfile), total, nextCursor: page.nextCursor };
    });
    res.json(body);
};
