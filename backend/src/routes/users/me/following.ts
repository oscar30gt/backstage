// /api/users/me/following — the artists followed by the user making the request.
// Requires authentication (meRouter), and rejects banned users when it reads them (see findMe).

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { BAD_REQUEST_400, CREATED_201, HttpError, NOT_FOUND_404, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { ArtistDAO, type ArtistFilter } from "../../../tables/artists.ts";
import { FollowingDAO } from "../../../tables/following.ts";
import { findArtist } from "../../artists/helpers.ts";
import { parseLimit, readQuery, toPage } from "../../pagination.ts";
import { findMe, isNonemptyString } from "../helpers.ts";

/**
 * Reads the username of the artist sent in the body.
 * @throws HttpError 400 if it is missing
 */
function readUsername(body: unknown): string {
    const { username } = (body ?? {}) as { username?: unknown };
    if (!isNonemptyString(username)) throw new HttpError(BAD_REQUEST_400, "username is required");
    return username;
}

/**
 * Artists the user follows, one page at a time (limit, after). total counts them all.
 * Banned artists are hidden.
 */
export const GET: RequestHandler = async (req, res) => {
    const { limit, after } = readQuery(req.query, "limit", "after");
    const pageSize = parseLimit(limit);

    const [artists, total] = await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        const filter: ArtistFilter = { query: null, genres: null, followedBy: me.username };
        const artists = await ArtistDAO.search(db, { ...filter, limit: pageSize + 1, after: after?.trim() ?? null });
        return [artists, await ArtistDAO.count(db, filter)] as const;
    });

    const page = toPage(artists, pageSize, "username");
    res.json({ following: page.rows, total, nextCursor: page.nextCursor });
};

/**
 * Follows the artist in the body, which is returned.
 */
export const POST: RequestHandler = async (req, res) => {
    const username = readUsername(req.body);
    const artist = await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        if (me.username === username) throw new HttpError(BAD_REQUEST_400, "You cannot follow yourself");
        const artist = await findArtist(db, username);
        await FollowingDAO.insert(db, me.username, artist.username);
        return artist;
    });
    res.status(CREATED_201).json({ artist });
};

/**
 * Stops following the artist in the body.
 */
export const DELETE: RequestHandler = async (req, res) => {
    const username = readUsername(req.body);
    await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        if (!await FollowingDAO.delete(db, me.username, username)) throw new HttpError(NOT_FOUND_404, "You are not following this artist");
    });
    res.status(NO_CONTENT_204).end();
};
