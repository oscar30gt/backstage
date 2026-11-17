// /api/users/:username — the public profile of a user, and whether its username is available.
// The artists it follows and the posts it likes are public too, and anyone can block it or report it.
// The rest of the routes below it are for admins only.

import { Router, type RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { optionalAuth, requireAdmin, requireAuth } from "../../../middleware/auth.ts";
import { findUser, findViewer, toModerated, toProfile, toPublicSettings } from "../helpers.ts";
import * as admin from "./admin.ts";
import * as acceptArtistRequest from "./artist-request/accept.ts";
import * as artistRequest from "./artist-request/index.ts";
import * as rejectArtistRequest from "./artist-request/reject.ts";
import * as ban from "./ban.ts";
import * as block from "./block.ts";
import * as following from "./following.ts";
import * as likedPosts from "./liked-posts.ts";
import * as report from "./report.ts";
import * as usernameAvailable from "./username-available.ts";

/**
 * Public profile of a user, with its public settings. Banned users are found only by admins,
 * which also see the moderation flags of the user. A user that blocks the viewer is shown as
 * "User not found", with every public setting off (see `toProfile`), but to admins.
 */
export const GET: RequestHandler<{ username: string }> = async (req, res) => {
    const [isAdmin, user] = await Database.transaction(async db => {
        const viewer = await findViewer(db, res.locals.userId);
        const isAdmin = viewer?.isAdmin ?? false;
        return [isAdmin, await findUser(db, req.params.username, isAdmin, isAdmin ? null : viewer?.username ?? null)] as const;
    });
    res.json({ user: { ...(isAdmin ? toModerated(user) : toProfile(user)), settings: toPublicSettings(user) } });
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

usernameRouter.route("/following")
    .get(optionalAuth, following.GET);

usernameRouter.route("/liked-posts")
    .get(optionalAuth, likedPosts.GET);

usernameRouter.route("/block").all(requireAuth)
    .get(block.GET)
    .post(block.POST)
    .delete(block.DELETE);

usernameRouter.route("/ban").all(requireAdmin)
    .get(ban.GET)
    .post(ban.POST)
    .delete(ban.DELETE);

usernameRouter.route("/admin").all(requireAdmin)
    .get(admin.GET)
    .post(admin.POST)
    .delete(admin.DELETE);

usernameRouter.route("/artist-request").all(requireAdmin)
    .get(artistRequest.GET);

usernameRouter.route("/artist-request/accept").all(requireAdmin)
    .post(acceptArtistRequest.POST);

usernameRouter.route("/artist-request/reject").all(requireAdmin)
    .post(rejectArtistRequest.POST);

usernameRouter.route("/report")
    .post(requireAuth, report.POST);
