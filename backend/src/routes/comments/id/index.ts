// /api/comments/:id — a comment. Anyone reads it; its author, the artist of its post and admins delete it.

import type { RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { FORBIDDEN_403, HttpError, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { CommentDAO } from "../../../persistence/tables/comments.ts";
import { findComment, toCommentRes } from "../helpers.ts";

/**
 * The comment, the same for everyone. The comments of banned users, and those on the posts
 * of banned artists, are found only by admins. Those of the users that block the viewer are not found.
 */
export const GET: RequestHandler<{ id: string }> = async (req, res) => {
    const comment = await Database.transaction(t => findComment(t, req.params.id, res.locals.isAdmin, res.locals.username));
    res.json({ comment: toCommentRes(comment) });
};

/**
 * Deletes the comment, with its replies. Only its author, the artist of its post and admins can.
 * Admins also find the hidden comments.
 */
export const DELETE: RequestHandler<{ id: string }> = async (req, res) => {
    const me: string = res.locals.username;
    const isAdmin: boolean = res.locals.isAdmin;
    await Database.transaction(async t => {
        const comment = await findComment(t, req.params.id, isAdmin);
        if (comment.author !== me && comment.postOwner !== me && !isAdmin) throw new HttpError(FORBIDDEN_403, "You cannot delete this comment");
        await CommentDAO.delete(t, comment.id);
    });
    res.status(NO_CONTENT_204).end();
};
