// /api/reports — the reports made by users, for admins to review. Admins only.
// Reports are made under the path of what they report (e.g. /api/posts/:id/report).
// Its router mounts every route under /api/reports.

import { Router, type RequestHandler } from "express";
import { Database } from "../../persistence/database.ts";
import { requireAdmin } from "../../middleware/auth.ts";
import { BAD_REQUEST_400, HttpError } from "../../middleware/errors.ts";
import { ReportDAO, type ReportFilter } from "../../persistence/tables/reports.ts";
import { parseAfterId, parseId, parseLimit, readQuery, toPage } from "../pagination.ts";
import { TARGET_COLUMNS, toReportRes, type TargetType } from "./helpers.ts";
import * as id from "./id/index.ts";

/**
 * Lists reports, newest first, one page at a time (limit, after), optionally only those of a kind
 * of target (type) or of one target (type and target_id). total counts the matches on every page.
 */
export const GET: RequestHandler = async (req, res) => {
    const query = readQuery(req.query, "limit", "after", "type", "target_id");
    const pageSize = parseLimit(query.limit);
    const after = parseAfterId(query.after);

    const type = query.type as TargetType | undefined;
    if (type !== undefined && !Object.hasOwn(TARGET_COLUMNS, type)) throw new HttpError(BAD_REQUEST_400, "type must be user, post, comment or date");
    const target = query.target_id?.trim();
    if (target !== undefined && type === undefined) throw new HttpError(BAD_REQUEST_400, "target_id must be sent with type");
    if (target !== undefined && type !== "user" && parseId(target) === null) throw new HttpError(BAD_REQUEST_400, "target_id must be a positive integer");
    const filter: ReportFilter = { type: type === undefined ? null : TARGET_COLUMNS[type], target: target ?? null };

    // One report more than asked tells whether there is a next page
    const [reports, total] = await Database.transaction(async t => {
        const reports = await ReportDAO.search(t, { ...filter, limit: pageSize + 1, after });
        return [reports, await ReportDAO.count(t, filter)] as const;
    });

    const page = toPage(reports, pageSize, "id");
    res.json({ reports: page.rows.map(toReportRes), total, nextCursor: page.nextCursor });
};


// -------- Router -----------------------------------------------------------------------


export const reportsRouter = Router();

reportsRouter.use(requireAdmin);

reportsRouter.route("/")
    .get(GET);

reportsRouter.route("/:id")
    .delete(id.DELETE);
