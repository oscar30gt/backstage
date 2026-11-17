// /api/posts/:id/comments — the comments on a post that reply to no other comment. Anyone reads them;
// writing one requires authentication (postsRouter).

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { CREATED_201, FORBIDDEN_403, HttpError, NOT_FOUND_404 } from "../../../middleware/errors.ts";
import { CommentDAO, type CommentFilter } from "../../../tables/comments.ts";
import { readNewComment, toCommentRes } from "../../comments/helpers.ts";
import { parseAfterId, parseLimit, readQuery, toPage } from "../../pagination.ts";
import { findMe, findViewer } from "../../users/helpers.ts";
import { findPost } from "../helpers.ts";

/**
 * Comments on the post that reply to no other, oldest first, one page at a time (limit, after).
 * total counts them all. The comments of banned users, and of those that block the user making the request, are hidden.
 * The posts of the artists that block it are not found.
 */
export const GET: RequestHandler<{ id: string }> = async (req, res) => {
    const { limit, after } = readQuery(req.query, "limit", "after");
    const pageSize = parseLimit(limit);
    const afterId = parseAfterId(after);

    const [comments, total] = await Database.transaction(async db => {
        const viewer = (await findViewer(db, res.locals.userId))?.username ?? null;
        const post = await findPost(db, req.params.id, false, viewer);
        const filter: CommentFilter = { post: post.id, parent: null };
        const comments = await CommentDAO.search(db, { ...filter, limit: pageSize + 1, after: afterId }, viewer);
        return [comments, await CommentDAO.count(db, filter, viewer)] as const;
    });

    const page = toPage(comments, pageSize, "id");
    res.json({ comments: page.rows.map(toCommentRes), total, nextCursor: page.nextCursor });
};

/**
 * The user comments on the post, or replies to one of its comments (parent). Neither the post of an artist
 * that blocks the user nor the comment of a user that blocks it are found.
 */
export const POST: RequestHandler<{ id: string }> = async (req, res) => {
    const { content, parent } = readNewComment(req.body);

    const comment = await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        const post = await findPost(db, req.params.id, false, me.username);
        if (!post.commentsEnabled) throw new HttpError(FORBIDDEN_403, "Comments are disabled on this post");
        if (parent !== null) {
            const replied = await CommentDAO.findById(db, parent, false, me.username);
            if (replied?.post !== post.id) throw new HttpError(NOT_FOUND_404, "Parent comment not found");
        }
        return CommentDAO.insert(db, { author: me.username, post: post.id, content, parent });
    });
    res.status(CREATED_201).json({ comment: toCommentRes({ ...comment, replies: 0 }) });
};
