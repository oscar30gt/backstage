// /api/users/:username — the public profile of a user, and whether its username is available.
// The rest of the routes below it are for admins only.

import { Router, type RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { optionalAuth, requireAdmin } from "../../../middleware/auth.ts";
import { findUser, toModerated, toProfile, viewerIsAdmin } from "../helpers.ts";
import * as admin from "./admin.ts";
import * as artistRequest from "./artist-request.ts";
import * as ban from "./ban.ts";
import * as usernameAvailable from "./username-available.ts";

/**
 * Public profile of a user. Banned users are found only by admins,
 * which also see the moderation flags of the user.
 */
export const GET: RequestHandler<{ username: string }> = async (req, res) => {
    const [isAdmin, user] = await Database.transaction(async db => {
        const isAdmin = await viewerIsAdmin(db, res.locals.userId);
        return [isAdmin, await findUser(db, req.params.username, isAdmin)] as const;
    });
    res.json({ user: isAdmin ? toModerated(user) : toProfile(user) });
};

// -------- Router ---------------------------------------------------------------------

/**
 * mergeParams: req.params.username comes from the path it is mounted on.
 */
export const usernameRouter = Router({ mergeParams: true });

usernameRouter.route("/")
    .get(optionalAuth, GET);

usernameRouter.route("/username-available")
    .get(usernameAvailable.GET);

usernameRouter.route("/ban").all(requireAdmin)
    .post(ban.POST)
    .delete(ban.DELETE);

usernameRouter.route("/admin").all(requireAdmin)
    .post(admin.POST)
    .delete(admin.DELETE);

usernameRouter.route("/artist-request").all(requireAdmin)
    .get(artistRequest.GET)
    .post(artistRequest.POST)
    .delete(artistRequest.DELETE);
