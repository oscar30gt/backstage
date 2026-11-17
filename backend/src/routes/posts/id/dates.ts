// /api/posts/:id/dates — the dates (concerts) of a post. Read only: they are created with the post.

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { ConcertDAO } from "../../../tables/concerts.ts";
import { toDateRes } from "../../dates/helpers.ts";
import { parseAfterId, parseLimit, readQuery, toPage } from "../../pagination.ts";
import { findViewer } from "../../users/helpers.ts";
import { findPost } from "../helpers.ts";

/**
 * Dates of the post by start time, one page at a time (limit, after).
 * total counts them all. The posts of banned artists, and of those that block the user making the request, are not found.
 */
export const GET: RequestHandler<{ id: string }> = async (req, res) => {
    const { limit, after } = readQuery(req.query, "limit", "after");
    const pageSize = parseLimit(limit);
    const afterId = parseAfterId(after);

    // The post already counts its dates, so total needs no query of its own
    const [dates, total] = await Database.transaction(async db => {
        const post = await findPost(db, req.params.id, false, (await findViewer(db, res.locals.userId))?.username ?? null);
        const filter = { post: post.id, near: null, startsFrom: null, startsUntil: null };
        return [await ConcertDAO.search(db, { ...filter, limit: pageSize + 1, after: afterId }), post.concerts.length] as const;
    });

    const page = toPage(dates, pageSize, "id");
    res.json({ dates: page.rows.map(toDateRes), total, nextCursor: page.nextCursor });
};
