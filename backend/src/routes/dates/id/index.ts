// /api/dates/:id — a date (a concert of a post). Read only.

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { findDate, toDateRes } from "../helpers.ts";

/**
 * The date, the same for everyone. The dates of the posts of banned artists are hidden.
 */
export const GET: RequestHandler<{ id: string }> = async (req, res) => {
    const date = await Database.transaction(db => findDate(db, req.params.id));
    res.json({ date: toDateRes(date) });
};
