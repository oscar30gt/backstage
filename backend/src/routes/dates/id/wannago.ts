// /api/dates/:id/wannago — whether the user making the request wants to go to a date.
// Requires authentication (datesRouter). The dates of the artists that block the user are not found.

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { CONFLICT_409, HttpError, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { WannaGoDAO } from "../../../tables/wanna_go.ts";
import { findMe } from "../../users/helpers.ts";
import { findDate } from "../helpers.ts";

/**
 * Whether the user wants to go to the date.
 */
export const GET: RequestHandler<{ id: string }> = async (req, res) => {
    const wannago = await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        const date = await findDate(db, req.params.id, false, me.username);
        return WannaGoDAO.exists(db, me.username, date.id);
    });
    res.json({ wannago });
};

/**
 * The user marks that it wants to go to the date.
 */
export const POST: RequestHandler<{ id: string }> = async (req, res) => {
    await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        const date = await findDate(db, req.params.id, false, me.username);
        await WannaGoDAO.insert(db, me.username, date.id);
    });
    res.status(NO_CONTENT_204).end();
};

/**
 * The user removes its mark on the date.
 */
export const DELETE: RequestHandler<{ id: string }> = async (req, res) => {
    await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        const date = await findDate(db, req.params.id, false, me.username);
        if (!await WannaGoDAO.delete(db, me.username, date.id)) throw new HttpError(CONFLICT_409, "You have not marked this date as wannago");
    });
    res.status(NO_CONTENT_204).end();
};
