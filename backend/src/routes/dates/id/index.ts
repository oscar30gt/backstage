// /api/dates/:id — a date (a concert of a post). Read only.

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { findViewer } from "../../users/helpers.ts";
import { findDate, toDateRes } from "../helpers.ts";

/**
 * The date, the same for everyone. The dates of the posts of banned artists are found only by admins,
 * and those of the artists that block the viewer are not found.
 */
export const GET: RequestHandler<{ id: string }> = async (req, res) => {
    const date = await Database.transaction(async db => {
        const viewer = await findViewer(db, res.locals.userId);
        return findDate(db, req.params.id, viewer?.isAdmin ?? false, viewer?.username ?? null);
    });
    res.json({ date: toDateRes(date) });
};
