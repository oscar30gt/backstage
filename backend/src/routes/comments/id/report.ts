// /api/comments/:id/report — reports a comment. Requires authentication (commentsRouter).

import type { RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { CONFLICT_409, CREATED_201, HttpError } from "../../../middleware/errors.ts";
import { createReport, readReason, toReportRes } from "../../reports/helpers.ts";
import { findComment } from "../helpers.ts";

/**
 * The user reports the comment.
 */
export const POST: RequestHandler<{ id: string }> = async (req, res) => {
    const reason = readReason(req.body);
    const report = await Database.transaction(t =>
        createReport(t, res.locals.username, reason, async () => ({ comment: (await findComment(t, req.params.id)).id })));
    if (!report) throw new HttpError(CONFLICT_409, "You already reported this comment");
    res.status(CREATED_201).json({ report: toReportRes(report) });
};
