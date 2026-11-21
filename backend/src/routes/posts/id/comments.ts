// /api/posts/:id/comments — the comments on a post that reply to no other comment. Anyone reads them;
// writing one requires authentication (postsRouter).

import type { RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { CREATED_201, FORBIDDEN_403, HttpError, NOT_FOUND_404 } from "../../../middleware/errors.ts";
import { CommentDAO, type CommentFilter } from "../../../persistence/tables/comments.ts";
import { readNewComment, toCommentRes } from "../../comments/helpers.ts";
import { parseAfterId, parseLimit, readQuery, toPage } from "../../pagination.ts";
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

    const viewer: string | null = res.locals.username;
    const [comments, total] = await Database.transaction(async t => {
        const post = await findPost(t, req.params.id, false, viewer);
        const filter: CommentFilter = { post: post.id, parent: null };
        const comments = await CommentDAO.search(t, { ...filter, limit: pageSize + 1, after: afterId }, viewer);
        return [comments, await CommentDAO.count(t, filter, viewer)] as const;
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

    const me: string = res.locals.username;

    const comment = await Database.transaction(async t => {
        const post = await findPost(t, req.params.id, false, me);
        if (!post.commentsEnabled) throw new HttpError(FORBIDDEN_403, "Comments are disabled on this post");
        if (parent !== null) {
            const replied = await CommentDAO.findById(t, parent, false, me);
            if (replied?.post !== post.id) throw new HttpError(NOT_FOUND_404, "Parent comment not found");
        }
        return CommentDAO.insert(t, { author: me, post: post.id, content, parent });
    });
    res.status(CREATED_201).json({ comment: toCommentRes({ ...comment, replies: 0 }) });
};
