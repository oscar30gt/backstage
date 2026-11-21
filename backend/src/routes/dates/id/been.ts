// /api/dates/:id/been — whether the user making the request has been to a date, and its rating.
// Requires authentication (datesRouter). The dates of the artists that block the user are not found.

import type { RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { BAD_REQUEST_400, CONFLICT_409, HttpError, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { BeenDAO } from "../../../persistence/tables/been.ts";
import { findDate } from "../helpers.ts";

/**
 * Whether the user has been to the date, and its rating (null if not rated, or not been).
 */
export const GET: RequestHandler<{ id: string }> = async (req, res) => {
    const me: string = res.locals.username;
    const been = await Database.transaction(async t => {
        const date = await findDate(t, req.params.id, false, me);
        return BeenDAO.find(t, me, date.id);
    });
    res.json({ been: been !== null, rating: been?.rating ?? null });
};

/**
 * The user marks that it has been to the date, optionally rating it from 1 to 5.
 */
export const POST: RequestHandler<{ id: string }> = async (req, res) => {
    const { rating = null } = req.body ?? {};
    if (rating !== null && !(Number.isInteger(rating) && rating >= 1 && rating <= 5)) throw new HttpError(BAD_REQUEST_400, "rating must be an integer from 1 to 5, or null");

    const me: string = res.locals.username;

    await Database.transaction(async t => {
        const date = await findDate(t, req.params.id, false, me);
        if (!await BeenDAO.insert(t, { username: me, concert: date.id, rating })) throw new HttpError(CONFLICT_409, "You have already marked this date as been");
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
        if (!await BeenDAO.delete(t, me, date.id)) throw new HttpError(CONFLICT_409, "You have not marked this date as been");
    });
    res.status(NO_CONTENT_204).end();
};
