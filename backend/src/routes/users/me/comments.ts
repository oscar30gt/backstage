// /api/users/me/comments — the comments written by the user making the request, replies included.
// To comment, see /api/posts/:id/comments.
// Requires authentication (meRouter).

import type { RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { CommentDAO } from "../../../persistence/tables/comments.ts";
import { toCommentRes } from "../../comments/helpers.ts";
import { parseAfterId, parseLimit, readQuery, toPage } from "../../pagination.ts";

/**
 * Comments the user wrote, oldest first, one page at a time (limit, after). total counts them all.
 * Those on the posts of banned artists are hidden.
 */
export const GET: RequestHandler = async (req, res) => {
    const { limit, after } = readQuery(req.query, "limit", "after");
    const pageSize = parseLimit(limit);
    const afterId = parseAfterId(after);

    const me: string = res.locals.username;

    const [comments, total] = await Database.transaction(async t => {
        // One comment more than asked tells whether there is a next page
        const comments = await CommentDAO.searchByAuthor(t, { author: me, limit: pageSize + 1, after: afterId });
        return [comments, await CommentDAO.countByAuthor(t, me)] as const;
    });

    const page = toPage(comments, pageSize, "id");
    res.json({ comments: page.rows.map(toCommentRes), total, nextCursor: page.nextCursor });
};
