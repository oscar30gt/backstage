import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { NewReport, ReportDAO, ReportFilter, ReportSearch, ReportVO } from "../../reports.ts";


/** Columns of the "reports" table */
const COLS = `reports.id, reports.reporter, reports.reported_user AS "reportedUser", reports.post, reports.comment,
              reports.concert, reports.reason, reports.creation_date AS "creationDate"`;

/** The target of a report, as text, in the column of the `ReportTarget` in the placeholder $1 (null if it is not that kind) */
const TARGET = `CASE $1::text WHEN 'reportedUser' THEN reports.reported_user
                              WHEN 'post' THEN reports.post::text
                              WHEN 'comment' THEN reports.comment::text
                              WHEN 'concert' THEN reports.concert::text END`;

/** The reports a filter matches, using the placeholders $1 and $2 (see `filterParams`) */
const MATCHES = `($1::text IS NULL OR ${TARGET} IS NOT NULL) AND ($2::text IS NULL OR ${TARGET} = $2)`;

/** The values of the placeholders $1 and $2 of `MATCHES` */
const filterParams = ({ type, target }: ReportFilter): unknown[] => [type, target];

/** PostgreSQL implementation of `ReportDAO`. */
export class PgReportDAO implements ReportDAO {

    // ---- Reads ----

    async search(db: Database, search: ReportSearch): Promise<ReportVO[]> {
        return db.query<ReportVO>(
            `SELECT ${COLS} FROM reports
             WHERE ${MATCHES} AND ($3::bigint IS NULL OR reports.id < $3)
             ORDER BY reports.id DESC LIMIT $4`,
            [...filterParams(search), search.after, search.limit]
        );
    }

    async count(db: Database, filter: ReportFilter): Promise<number> {
        const row = await db.queryOne<{ count: number }>(`SELECT count(*) FROM reports WHERE ${MATCHES}`, filterParams(filter));
        return row!.count;
    }

    // ---- Writes ----

    async insert(db: Database, report: NewReport): Promise<ReportVO> {
        const row = await db.queryOne<ReportVO>(
            `INSERT INTO reports (reporter, reported_user, post, comment, concert, reason) VALUES ($1, $2, $3, $4, $5, $6)
             ON CONFLICT DO NOTHING RETURNING ${COLS}`,
            [report.reporter, report.reportedUser, report.post, report.comment, report.concert, report.reason]
        );
        if (!row) throw new DuplicateError(`"${report.reporter}" already reported this`);
        return row;
    }

    async delete(db: Database, id: number): Promise<boolean> {
        return await db.exec(`DELETE FROM reports WHERE id = $1`, [id]) > 0;
    }
}
