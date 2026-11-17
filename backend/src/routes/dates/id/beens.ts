// /api/dates/:id/beens — the users that have been to a date, and their ratings.
// Only the artist of the post sees who they are: everyone else, admins included, only gets how many and the average rating.

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { BeenDAO } from "../../../tables/been.ts";
import { parseLimit, readQuery, toPage } from "../../pagination.ts";
import { findViewer } from "../../users/helpers.ts";
import { findDate, viewerOwnsDate } from "../helpers.ts";

/**
 * Users that have been to the date and their ratings, one page at a time (limit, after), for the artist of the post.
 * total counts them all and avgRating averages every rating given, which is all the rest get. Banned users are always hidden.
 * The dates of the artists that block the viewer are not found.
 */
export const GET: RequestHandler<{ id: string }> = async (req, res) => {
    const { limit, after } = readQuery(req.query, "limit", "after");
    const pageSize = parseLimit(limit);

    const body = await Database.transaction(async db => {
        const viewer = await findViewer(db, res.locals.userId);
        const date = await findDate(db, req.params.id, false, viewer?.username ?? null);
        const { total, avgRating } = await BeenDAO.stats(db, date.id);
        if (!await viewerOwnsDate(db, viewer, date)) return { total, avgRating };

        const marks = await BeenDAO.search(db, { concert: date.id, limit: pageSize + 1, after: after?.trim() ?? null });
        const page = toPage(marks, pageSize, "username");
        return {
            beens: page.rows.map(({ username, rating }) => ({ username, rating })),
            avgRating, total, nextCursor: page.nextCursor,
        };
    });
    res.json(body);
};
