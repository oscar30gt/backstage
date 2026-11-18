// /api/posts/:id/report — reports a post. Requires authentication (postsRouter).

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { CREATED_201 } from "../../../middleware/errors.ts";
import { createReport, readReason, toReportRes } from "../../reports/helpers.ts";
import { findPost } from "../helpers.ts";

/**
 * The user reports the post.
 */
export const POST: RequestHandler<{ id: string }> = async (req, res) => {
    const reason = readReason(req.body);
    const report = await Database.transaction(db =>
        createReport(db, res.locals.username, reason, async () => ({ post: (await findPost(db, req.params.id)).id })));
    res.status(CREATED_201).json({ report: toReportRes(report) });
};
