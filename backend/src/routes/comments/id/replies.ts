// /api/comments/:id/replies — the replies to a comment. Public.

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { CommentDAO } from "../../../tables/comments.ts";
import { parseAfterId, parseLimit, readQuery, toPage } from "../../pagination.ts";
import { findComment, toCommentRes } from "../helpers.ts";

/**
 * Replies to the comment, oldest first, one page at a time (limit, after). total counts them all.
 * The replies of banned users are hidden.
 */
export const GET: RequestHandler<{ id: string }> = async (req, res) => {
    const { limit, after } = readQuery(req.query, "limit", "after");
    const pageSize = parseLimit(limit);
    const afterId = parseAfterId(after);

    // The comment already counts its replies, so total needs no query of its own
    const [replies, total] = await Database.transaction(async db => {
        const comment = await findComment(db, req.params.id);
        const replies = await CommentDAO.search(db, { post: comment.post, parent: comment.id, limit: pageSize + 1, after: afterId });
        return [replies, comment.replies] as const;
    });

    const page = toPage(replies, pageSize, "id");
    res.json({ replies: page.rows.map(toCommentRes), total, nextCursor: page.nextCursor });
};
