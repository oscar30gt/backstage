// /api/posts/:id — a post. Anyone can read it; its owner and admins delete it.

import type { RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { FORBIDDEN_403, HttpError, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { PostDAO } from "../../../persistence/tables/posts.ts";
import { findPost, toPostRes } from "../helpers.ts";

/**
 * The post, the same for everyone but liked, which tells whether the user making the request likes it.
 * The posts of banned artists are found only by admins.
 */
export const GET: RequestHandler<{ id: string }> = async (req, res) => {
    const viewer: string | null = res.locals.username;
    const isAdmin: boolean = res.locals.isAdmin;
    const post = await Database.transaction(t => findPost(t, req.params.id, isAdmin, viewer));
    res.json({ post: toPostRes(post) });
};

/**
 * Deletes the post, with its concerts, mentions and comments. Only its owner and admins can.
 * Admins also find the posts of banned artists.
 */
export const DELETE: RequestHandler<{ id: string }> = async (req, res) => {
    const me: string = res.locals.username;
    const isAdmin: boolean = res.locals.isAdmin;
    await Database.transaction(async t => {
        const post = await findPost(t, req.params.id, isAdmin);
        if (post.owner !== me && !isAdmin) throw new HttpError(FORBIDDEN_403, "You cannot delete this post");
        await PostDAO.delete(t, post.id);
    });
    res.status(NO_CONTENT_204).end();
};
