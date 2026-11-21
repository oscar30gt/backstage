// /api/users/:username/report — reports a user. Requires authentication (usernameRouter).

import type { RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { BAD_REQUEST_400, CONFLICT_409, CREATED_201, HttpError } from "../../../middleware/errors.ts";
import { createReport, readReason, toReportRes } from "../../reports/helpers.ts";
import { findUser } from "../helpers.ts";

/**
 * The user reports another user. Banned users are not found.
 */
export const POST: RequestHandler<{ username: string }> = async (req, res) => {
    const reason = readReason(req.body);
    const report = await Database.transaction(t =>
        createReport(t, res.locals.username, reason, async me => {
            if (me === req.params.username) throw new HttpError(BAD_REQUEST_400, "You cannot report yourself");
            return { reportedUser: (await findUser(t, req.params.username, false)).username };
        }));
    if (!report) throw new HttpError(CONFLICT_409, "You already reported this user");
    res.status(CREATED_201).json({ report: toReportRes(report) });
};
