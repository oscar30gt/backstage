// /api/reports/:id — a report. Admins only (reportsRouter).

import type { RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { HttpError, NOT_FOUND_404, NO_CONTENT_204 } from "../../../middleware/errors.ts";
import { ReportDAO } from "../../../persistence/tables/reports.ts";
import { parseId } from "../../pagination.ts";

/**
 * Admin deletes the report, once it is resolved.
 */
export const DELETE: RequestHandler<{ id: string }> = async (req, res) => {
    const id = parseId(req.params.id);
    const deleted = id !== null && await Database.transaction(t => ReportDAO.delete(t, id));
    if (!deleted) throw new HttpError(NOT_FOUND_404, "Report not found");
    res.status(NO_CONTENT_204).end();
};
