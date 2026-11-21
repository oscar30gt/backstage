// /api/dates/:id — a date (a concert of a post). Read only.

import type { RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { findDate, toDateRes } from "../helpers.ts";

/**
 * The date, the same for everyone. The dates of the posts of banned artists are found only by admins,
 * and those of the artists that block the viewer are not found.
 */
export const GET: RequestHandler<{ id: string }> = async (req, res) => {
    const viewer: string | null = res.locals.username;
    const isAdmin: boolean = res.locals.isAdmin;
    const date = await Database.transaction(t => findDate(t, req.params.id, isAdmin, viewer));
    res.json({ date: toDateRes(date) });
};
