// /api/users/me/comments — the comments written by the user making the request, replies included.
// To comment, see /api/posts/:id/comments.
// Requires authentication (meRouter), and rejects banned users when it reads them (see findMe).

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { CommentDAO } from "../../../tables/comments.ts";
import { toCommentRes } from "../../comments/helpers.ts";
import { parseAfterId, parseLimit, readQuery, toPage } from "../../pagination.ts";
import { findMe } from "../helpers.ts";

/**
 * Comments the user wrote, oldest first, one page at a time (limit, after). total counts them all.
 * Those on the posts of banned artists are hidden.
 */
export const GET: RequestHandler = async (req, res) => {
    const { limit, after } = readQuery(req.query, "limit", "after");
    const pageSize = parseLimit(limit);
    const afterId = parseAfterId(after);

    const [comments, total] = await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        // One comment more than asked tells whether there is a next page
        const comments = await CommentDAO.searchByAuthor(db, { author: me.username, limit: pageSize + 1, after: afterId });
        return [comments, await CommentDAO.countByAuthor(db, me.username)] as const;
    });

    const page = toPage(comments, pageSize, "id");
    res.json({ comments: page.rows.map(toCommentRes), total, nextCursor: page.nextCursor });
};
