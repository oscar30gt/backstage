// /api/comments/:id — a comment. Anyone reads it; its author, the artist of its post and admins delete it.

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { FORBIDDEN_403, HttpError, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { CommentDAO } from "../../../tables/comments.ts";
import { findMe, findViewer } from "../../users/helpers.ts";
import { findComment, toCommentRes } from "../helpers.ts";

/**
 * The comment, the same for everyone. The comments of banned users, and those on the posts
 * of banned artists, are found only by admins. Those of the users that block the viewer are not found.
 */
export const GET: RequestHandler<{ id: string }> = async (req, res) => {
    const comment = await Database.transaction(async db => {
        const viewer = await findViewer(db, res.locals.userId);
        return findComment(db, req.params.id, viewer?.isAdmin ?? false, viewer?.username ?? null);
    });
    res.json({ comment: toCommentRes(comment) });
};

/**
 * Deletes the comment, with its replies. Only its author, the artist of its post and admins can.
 * Admins also find the hidden comments.
 */
export const DELETE: RequestHandler<{ id: string }> = async (req, res) => {
    await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        const comment = await findComment(db, req.params.id, me.isAdmin);
        if (comment.author !== me.username && comment.postOwner !== me.username && !me.isAdmin) throw new HttpError(FORBIDDEN_403, "You cannot delete this comment");
        await CommentDAO.delete(db, comment.id);
    });
    res.status(NO_CONTENT_204).end();
};
