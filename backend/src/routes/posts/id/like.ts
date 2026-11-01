// /api/posts/:id/like — whether the user making the request likes a post. Requires authentication (postsRouter).

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { CONFLICT_409, HttpError, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { LikeDAO } from "../../../tables/likes.ts";
import { findMe } from "../../users/helpers.ts";
import { findPost } from "../helpers.ts";

/**
 * Whether the user likes the post.
 */
export const GET: RequestHandler<{ id: string }> = async (req, res) => {
    const liked = await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        const post = await findPost(db, req.params.id);
        return LikeDAO.exists(db, me.username, post.id);
    });
    res.json({ liked });
};

/**
 * The user likes the post.
 */
export const POST: RequestHandler<{ id: string }> = async (req, res) => {
    await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        const post = await findPost(db, req.params.id);
        await LikeDAO.insert(db, me.username, post.id);
    });
    res.status(NO_CONTENT_204).end();
};

/**
 * The user stops liking the post.
 */
export const DELETE: RequestHandler<{ id: string }> = async (req, res) => {
    await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        const post = await findPost(db, req.params.id);
        if (!await LikeDAO.delete(db, me.username, post.id)) throw new HttpError(CONFLICT_409, "You do not like this post");
    });
    res.status(NO_CONTENT_204).end();
};
