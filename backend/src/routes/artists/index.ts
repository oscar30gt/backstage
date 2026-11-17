// /api/artists — search of artists. Its router mounts every route under /api/artists.

import { Router, type RequestHandler } from "express";
import { Database } from "../../lib/database.ts";
import { readGenres } from "../../lib/genres.ts";
import { optionalAuth, requireAuth } from "../../middleware/auth.ts";
import { ArtistDAO, type ArtistFilter } from "../../tables/artists.ts";
import { parseBanned, parseLimit, readQuery, toPage } from "../pagination.ts";
import { findViewer } from "../users/helpers.ts";
import * as me from "./me/index.ts";
import * as meFollowers from "./me/followers.ts";
import * as username from "./username/index.ts";
import * as follow from "./username/follow.ts";

/**
 * Searches artists by username or name (q) and genres (any of them, each one of the app), one page at a time (limit, after),
 * optionally filtered by ban (banned). total counts the matches on every page.
 * Banned artists are hidden from non-admins requests, and those that block the user making the request from it.
 */
export const GET: RequestHandler = async (req, res) => {
    const { q, genres, limit, after, banned } = readQuery(req.query, "q", "genres", "limit", "after", "banned");
    const pageSize = parseLimit(limit);
    const genreList = readGenres(genres?.split(",") ?? [], "genres");
    const filter: ArtistFilter = {
        query: q?.trim() ?? null,
        genres: genreList.length > 0 ? genreList : null,
        isBanned: parseBanned(banned),
    };

    // One artist more than asked tells whether there is a next page
    const [artists, total] = await Database.transaction(async db => {
        const viewer = await findViewer(db, res.locals.userId);
        const isAdmin = viewer?.isAdmin ?? false;
        const artists = await ArtistDAO.search(db, { ...filter, limit: pageSize + 1, after: after?.trim() ?? null }, isAdmin, viewer?.username ?? null);
        return [artists, await ArtistDAO.count(db, filter, isAdmin, viewer?.username ?? null)] as const;
    });

    const page = toPage(artists, pageSize, "username");
    res.json({ artists: page.rows, total, nextCursor: page.nextCursor });
};

// -------- Router ---------------------------------------------------------------------

export const artistsRouter = Router();

artistsRouter.route("/")
    .get(optionalAuth, GET);

// Before "/:username", so "me" is not treated as a username
artistsRouter.route("/me").all(requireAuth)
    .get(me.GET)
    .patch(me.PATCH);

artistsRouter.route("/me/followers").all(requireAuth)
    .get(meFollowers.GET);

artistsRouter.route("/:username")
    .get(optionalAuth, username.GET);

artistsRouter.route("/:username/follow").all(requireAuth)
    .get(follow.GET)
    .post(follow.POST)
    .delete(follow.DELETE);

