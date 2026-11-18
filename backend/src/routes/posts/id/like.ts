// /api/posts/:id/like — whether the user making the request likes a post. Requires authentication (postsRouter).
// The posts of the artists that block the user are not found.

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { CONFLICT_409, HttpError, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { LikeDAO } from "../../../tables/likes.ts";
import { findPost } from "../helpers.ts";

/**
 * Whether the user likes the post.
 */
export const GET: RequestHandler<{ id: string }> = async (req, res) => {
    const me: string = res.locals.username;
    const liked = await Database.transaction(async db => {
        const post = await findPost(db, req.params.id, false, me);
        return LikeDAO.exists(db, me, post.id);
    });
    res.json({ liked });
};

/**
 * The user likes the post.
 */
export const POST: RequestHandler<{ id: string }> = async (req, res) => {
    const me: string = res.locals.username;
    await Database.transaction(async db => {
        const post = await findPost(db, req.params.id, false, me);
        if (!await LikeDAO.insert(db, me, post.id)) throw new HttpError(CONFLICT_409, "You already like this post");
    });
    res.status(NO_CONTENT_204).end();
};

/**
 * The user stops liking the post.
 */
export const DELETE: RequestHandler<{ id: string }> = async (req, res) => {
    const me: string = res.locals.username;
    await Database.transaction(async db => {
        const post = await findPost(db, req.params.id, false, me);
        if (!await LikeDAO.delete(db, me, post.id)) throw new HttpError(CONFLICT_409, "You do not like this post");
    });
    res.status(NO_CONTENT_204).end();
};
