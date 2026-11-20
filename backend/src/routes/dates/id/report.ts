// /api/dates/:id/report — reports a date. Requires authentication (datesRouter).

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { CONFLICT_409, CREATED_201, HttpError } from "../../../middleware/errors.ts";
import { createReport, readReason, toReportRes } from "../../reports/helpers.ts";
import { findDate } from "../helpers.ts";

/**
 * The user reports the date.
 */
export const POST: RequestHandler<{ id: string }> = async (req, res) => {
    const reason = readReason(req.body);
    const report = await Database.transaction(db =>
        createReport(db, res.locals.username, reason, async () => ({ concert: (await findDate(db, req.params.id)).id })));
    if (!report) throw new HttpError(CONFLICT_409, "You already reported this date");
    res.status(CREATED_201).json({ report: toReportRes(report) });
};
