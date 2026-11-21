// Helpers shared by the routes that work with comments. Not a route: it only converts, validates and finds comments.

import type { Transaction } from "../../persistence/database.ts";
import { BAD_REQUEST_400, HttpError, NOT_FOUND_404 } from "../../middleware/errors.ts";
import { CommentDAO, type CommentDetails } from "../../persistence/tables/comments.ts";
import { parseId } from "../pagination.ts";
import { isNonemptyString } from "../users/helpers.ts";


// -------- Responses --------------------------------------------------------------------


/**
 * What the API shows of a comment: the same for everyone.
 */
export type CommentRes = {
    id: number;
    content: string;
    author: string;
    post: number;
    parent: number | null;
    creationDate: Date;
    replies: number;
    authorIsArtist: boolean;
};

/**
 * Converts a comment with its number of replies to what the API shows of a comment.
 */
export function toCommentRes(comment: Omit<CommentDetails, "postOwner">): CommentRes {
    return {
        id: comment.id, content: comment.content, author: comment.author, post: comment.post,
        parent: comment.parent, creationDate: comment.creationDate, replies: comment.replies,
        authorIsArtist: comment.authorIsArtist,
    };
}


// -------- Validation -------------------------------------------------------------------


/** Longest comment accepted */
const MAX_CONTENT_LENGTH = 2000;

/**
 * Reads the body of a new comment: its content, and the id of the comment it replies to.
 * @throws HttpError 400 if a field is missing or not valid
 */
export function readNewComment(body: unknown): { content: string; parent: number | null } {
    const { content, parent = null } = (body ?? {}) as Record<string, unknown>;
    if (!isNonemptyString(content) || content.length > MAX_CONTENT_LENGTH) throw new HttpError(BAD_REQUEST_400, `content must be non-empty text up to ${MAX_CONTENT_LENGTH} characters`);
    if (parent !== null && (!Number.isSafeInteger(parent) || (parent as number) <= 0)) throw new HttpError(BAD_REQUEST_400, "parent must be the id of a comment, or null");
    return { content, parent: parent as number | null };
}


// -------- Comments of the request ------------------------------------------------------


/**
 * The comment in the path. Used by the routes under /api/comments/:id.
 * @param includeBanned whether the comments of banned users, or on the posts of banned artists, are found too
 * @param viewer username of the user making the request, or null. The comments of the users that block it are not found
 * @throws HttpError 404 if there is no such comment, or the id is not a positive integer
 */
export async function findComment(t: Transaction, id: string, includeBanned = false, viewer: string | null = null): Promise<CommentDetails> {
    const commentId = parseId(id);
    const comment = commentId === null ? null : await CommentDAO.findById(t, commentId, includeBanned, viewer);
    if (!comment) throw new HttpError(NOT_FOUND_404, "Comment not found");
    return comment;
}
