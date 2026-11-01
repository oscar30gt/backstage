// Helpers shared by the routes that work with reports. Not a route: it only converts, validates and creates reports.
// Reports are made under the path of what they report (e.g. /api/posts/:id/report), and only admins read them.

import type { Database } from "../../lib/database.ts";
import { BAD_REQUEST_400, HttpError } from "../../middleware/errors.ts";
import { ReportDAO, type NewReport, type ReportTarget, type ReportVO } from "../../tables/reports.ts";
import { findMe, isNonemptyString } from "../users/helpers.ts";


// -------- Responses ------------------------------------------------------------------


/** The kinds of report targets, as the API names them */
export type TargetType = "user" | "post" | "comment" | "date";

/** The field of each kind of target */
export const TARGET_COLUMNS: Record<TargetType, ReportTarget> = { user: "reportedUser", post: "post", comment: "comment", date: "concert" };

/**
 * What the API shows of a report. Its target has a single key, the kind of target, whose value is
 * its username (user) or its id (post, comment, date).
 */
export type ReportRes = {
    id: number;
    reporter: string;
    reason: string;
    creationDate: Date;
    target: Partial<Record<TargetType, string | number>>;
};

/**
 * Converts a ReportVO to what the API shows of a report.
 */
export function toReportRes(report: ReportVO): ReportRes {
    const type = (Object.keys(TARGET_COLUMNS) as TargetType[]).find(type => report[TARGET_COLUMNS[type]] !== null)!;
    return {
        id: report.id, reporter: report.reporter, reason: report.reason ?? "", creationDate: report.creationDate,
        target: { [type]: report[TARGET_COLUMNS[type]]! },
    };
}

// -------- Validation -----------------------------------------------------------------

/** Longest reason accepted */
const MAX_REASON_LENGTH = 1000;

/**
 * Reads the reason sent in the body of a new report.
 * @throws HttpError 400 if it is missing or not valid
 */
export function readReason(body: unknown): string {
    const { reason } = (body ?? {}) as { reason?: unknown };
    if (!isNonemptyString(reason) || reason.length > MAX_REASON_LENGTH) throw new HttpError(BAD_REQUEST_400, `reason must be non-empty text up to ${MAX_REASON_LENGTH} characters`);
    return reason;
}

// -------- Creation -------------------------------------------------------------------

/**
 * Reports something on behalf of the user making the request.
 * @param findTarget finds the target (throwing 404 if it is not visible), given the user making the request
 * @returns the new report
 * @throws HttpError 404 if the user has not signed up yet, 403 if it is banned
 * @throws DuplicateError if the user already reported the target
 */
export async function createReport(
    db: Database, authId: string, reason: string,
    findTarget: (me: string) => Promise<Partial<Pick<NewReport, ReportTarget>>>,
): Promise<ReportVO> {
    const me = await findMe(db, authId);
    const target = await findTarget(me.username);
    return ReportDAO.insert(db, { reporter: me.username, reportedUser: null, post: null, comment: null, concert: null, ...target, reason });
}
