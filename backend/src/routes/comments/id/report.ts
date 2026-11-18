// /api/comments/:id/report — reports a comment. Requires authentication (commentsRouter).

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { CREATED_201 } from "../../../middleware/errors.ts";
import { createReport, readReason, toReportRes } from "../../reports/helpers.ts";
import { findComment } from "../helpers.ts";

/**
 * The user reports the comment.
 */
export const POST: RequestHandler<{ id: string }> = async (req, res) => {
    const reason = readReason(req.body);
    const report = await Database.transaction(db =>
        createReport(db, res.locals.username, reason, async () => ({ comment: (await findComment(db, req.params.id)).id })));
    res.status(CREATED_201).json({ report: toReportRes(report) });
};
