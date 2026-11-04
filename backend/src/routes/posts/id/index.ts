// /api/posts/:id — a post. Anyone can read it; its owner and admins delete it.

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { FORBIDDEN_403, HttpError, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { PostDAO } from "../../../tables/posts.ts";
import { findMe, findViewer } from "../../users/helpers.ts";
import { findPost, toPostRes } from "../helpers.ts";

/**
 * The post, the same for everyone but liked, which tells whether the user making the request likes it.
 * The posts of banned artists are found only by admins.
 */
export const GET: RequestHandler<{ id: string }> = async (req, res) => {
    const post = await Database.transaction(async db => {
        const viewer = await findViewer(db, res.locals.userId);
        return findPost(db, req.params.id, viewer?.isAdmin ?? false, viewer?.username ?? null);
    });
    res.json({ post: toPostRes(post) });
};

/**
 * Deletes the post, with its concerts, mentions and comments. Only its owner and admins can.
 * Admins also find the posts of banned artists.
 */
export const DELETE: RequestHandler<{ id: string }> = async (req, res) => {
    await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        const post = await findPost(db, req.params.id, me.isAdmin);
        if (post.owner !== me.username && !me.isAdmin) throw new HttpError(FORBIDDEN_403, "You cannot delete this post");
        await PostDAO.delete(db, post.id);
    });
    res.status(NO_CONTENT_204).end();
};
