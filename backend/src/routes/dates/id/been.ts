// /api/dates/:id/been — whether the user making the request has been to a date, and its rating.
// Requires authentication (datesRouter). The dates of the artists that block the user are not found.

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { BAD_REQUEST_400, CONFLICT_409, HttpError, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { BeenDAO } from "../../../tables/been.ts";
import { findMe } from "../../users/helpers.ts";
import { findDate } from "../helpers.ts";

/**
 * Whether the user has been to the date, and its rating (null if not rated, or not been).
 */
export const GET: RequestHandler<{ id: string }> = async (req, res) => {
    const been = await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        const date = await findDate(db, req.params.id, false, me.username);
        return BeenDAO.find(db, me.username, date.id);
    });
    res.json({ been: been !== null, rating: been?.rating ?? null });
};

/**
 * The user marks that it has been to the date, optionally rating it from 1 to 5.
 */
export const POST: RequestHandler<{ id: string }> = async (req, res) => {
    const { rating = null } = req.body ?? {};
    if (rating !== null && !(Number.isInteger(rating) && rating >= 1 && rating <= 5)) throw new HttpError(BAD_REQUEST_400, "rating must be an integer from 1 to 5, or null");

    await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        const date = await findDate(db, req.params.id, false, me.username);
        await BeenDAO.insert(db, { username: me.username, concert: date.id, rating });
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
        if (!await BeenDAO.delete(db, me.username, date.id)) throw new HttpError(CONFLICT_409, "You have not marked this date as been");
    });
    res.status(NO_CONTENT_204).end();
};
