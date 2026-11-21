// /api/dates/:id/wannago — whether the user making the request wants to go to a date.
// Requires authentication (datesRouter). The dates of the artists that block the user are not found.

import type { RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { CONFLICT_409, HttpError, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { WannaGoDAO } from "../../../persistence/tables/wanna_go.ts";
import { findDate } from "../helpers.ts";

/**
 * Whether the user wants to go to the date.
 */
export const GET: RequestHandler<{ id: string }> = async (req, res) => {
    const me: string = res.locals.username;
    const wannago = await Database.transaction(async t => {
        const date = await findDate(t, req.params.id, false, me);
        return WannaGoDAO.exists(t, me, date.id);
    });
    res.json({ wannago });
};

/**
 * The user marks that it wants to go to the date.
 */
export const POST: RequestHandler<{ id: string }> = async (req, res) => {
    const me: string = res.locals.username;
    await Database.transaction(async t => {
        const date = await findDate(t, req.params.id, false, me);
        if (!await WannaGoDAO.insert(t, me, date.id)) throw new HttpError(CONFLICT_409, "You have already marked this date as wannago");
    });
    res.status(NO_CONTENT_204).end();
};

/**
 * The user removes its mark on the date.
 */
export const DELETE: RequestHandler<{ id: string }> = async (req, res) => {
    const me: string = res.locals.username;
    await Database.transaction(async t => {
        const date = await findDate(t, req.params.id, false, me);
        if (!await WannaGoDAO.delete(t, me, date.id)) throw new HttpError(CONFLICT_409, "You have not marked this date as wannago");
    });
    res.status(NO_CONTENT_204).end();
};
