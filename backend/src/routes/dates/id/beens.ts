// /api/dates/:id/beens — the users that have been to a date, and their ratings.
// Only the artist of the post sees who they are: everyone else, admins included, only gets how many and the average rating.

import type { RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { BeenDAO } from "../../../persistence/tables/been.ts";
import { parseLimit, readQuery, toPage } from "../../pagination.ts";
import { findDate, viewerOwnsDate } from "../helpers.ts";

/**
 * Users that have been to the date and their ratings, one page at a time (limit, after), for the artist of the post.
 * total counts them all and avgRating averages every rating given, which is all the rest get. Banned users are always hidden.
 * The dates of the artists that block the viewer are not found.
 */
export const GET: RequestHandler<{ id: string }> = async (req, res) => {
    const { limit, after } = readQuery(req.query, "limit", "after");
    const pageSize = parseLimit(limit);

    const viewer: string | null = res.locals.username;

    const body = await Database.transaction(async t => {
        const date = await findDate(t, req.params.id, false, viewer);
        const { total, avgRating } = await BeenDAO.stats(t, date.id);
        if (!await viewerOwnsDate(t, viewer, date)) return { total, avgRating };

        const marks = await BeenDAO.search(t, { concert: date.id, limit: pageSize + 1, after: after?.trim() ?? null });
        const page = toPage(marks, pageSize, "username");
        return {
            beens: page.rows.map(({ username, rating }) => ({ username, rating })),
            avgRating, total, nextCursor: page.nextCursor,
        };
    });
    res.json(body);
};
