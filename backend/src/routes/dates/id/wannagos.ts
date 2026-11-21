// /api/dates/:id/wannagos — the users that want to go to a date.
// Only the artist of the post sees who they are: everyone else, admins included, only gets how many.

import type { RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { WannaGoDAO } from "../../../persistence/tables/wanna_go.ts";
import { parseLimit, readQuery, toPage } from "../../pagination.ts";
import { findDate, viewerOwnsDate } from "../helpers.ts";

/**
 * Usernames of the users that want to go to the date, one page at a time (limit, after), for the artist of the post.
 * total counts them all, and is the only thing the rest get. Banned users are always hidden.
 * The dates of the artists that block the viewer are not found.
 */
export const GET: RequestHandler<{ id: string }> = async (req, res) => {
    const { limit, after } = readQuery(req.query, "limit", "after");
    const pageSize = parseLimit(limit);

    const viewer: string | null = res.locals.username;

    const body = await Database.transaction(async t => {
        const date = await findDate(t, req.params.id, false, viewer);
        const total = await WannaGoDAO.count(t, date.id);
        if (!await viewerOwnsDate(t, viewer, date)) return { total };

        const marks = await WannaGoDAO.search(t, { concert: date.id, limit: pageSize + 1, after: after?.trim() ?? null });
        const page = toPage(marks, pageSize, "username");
        return { wannagos: page.rows.map(mark => mark.username), total, nextCursor: page.nextCursor };
    });
    res.json(body);
};
