// /api/comments/:id/replies — the replies to a comment. Public, but the users that block the viewer are left out.

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { CommentDAO } from "../../../tables/comments.ts";
import { parseAfterId, parseLimit, readQuery, toPage } from "../../pagination.ts";
import { findViewer } from "../../users/helpers.ts";
import { findComment, toCommentRes } from "../helpers.ts";

/**
 * Replies to the comment, oldest first, one page at a time (limit, after). total counts them all.
 * The replies of banned users, and of those that block the viewer, are hidden. The comments of the users
 * that block the viewer are not found.
 */
export const GET: RequestHandler<{ id: string }> = async (req, res) => {
    const { limit, after } = readQuery(req.query, "limit", "after");
    const pageSize = parseLimit(limit);
    const afterId = parseAfterId(after);

    // The comment already counts its replies, so total needs no query of its own
    const [replies, total] = await Database.transaction(async db => {
        const viewer = (await findViewer(db, res.locals.userId))?.username ?? null;
        const comment = await findComment(db, req.params.id, false, viewer);
        const replies = await CommentDAO.search(db, { post: comment.post, parent: comment.id, limit: pageSize + 1, after: afterId }, viewer);
        return [replies, comment.replies] as const;
    });

    const page = toPage(replies, pageSize, "id");
    res.json({ replies: page.rows.map(toCommentRes), total, nextCursor: page.nextCursor });
};
