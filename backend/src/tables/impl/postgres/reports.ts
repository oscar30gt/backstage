import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { ReportDAO, ReportVO } from "../../reports.ts";
import { hideBanned, commentNotBanned, concertNotBanned, postNotBanned, userNotBanned } from "../../../utils/moderation.ts";


/** Columns of the "reports" table */
const COLS = "id, reporter, account, post, comment, concert, reason, date";

/** Hides the reports made by banned users or about banned users and their content */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, userNotBanned("reports.reporter"), userNotBanned("reports.account"), postNotBanned("reports.post"), commentNotBanned("reports.comment"), concertNotBanned("reports.concert"));

/** PostgreSQL implementation of {@link ReportDAO}. */
export class PgReportDAO implements ReportDAO {

    async findById(db: Database, id: number, includeBanned = false): Promise<ReportVO | null> {
        return db.queryOne<ReportVO>(
            `SELECT ${COLS} FROM reports WHERE id = $1 AND ${visible(includeBanned)}`,
            [id]
        );
    }

    async findAll(db: Database, includeBanned = false): Promise<ReportVO[]> {
        return db.query<ReportVO>(`SELECT ${COLS} FROM reports WHERE ${visible(includeBanned)} ORDER BY date DESC`);
    }

    async findByReporter(db: Database, reporter: string, includeBanned = false): Promise<ReportVO[]> {
        return db.query<ReportVO>(
            `SELECT ${COLS} FROM reports WHERE reporter = $1 AND ${visible(includeBanned)} ORDER BY date DESC`,
            [reporter]
        );
    }

    async findByAccount(db: Database, account: string, includeBanned = false): Promise<ReportVO[]> {
        return db.query<ReportVO>(
            `SELECT ${COLS} FROM reports WHERE account = $1 AND ${visible(includeBanned)} ORDER BY date DESC`,
            [account]
        );
    }

    async findByPost(db: Database, post: number, includeBanned = false): Promise<ReportVO[]> {
        return db.query<ReportVO>(
            `SELECT ${COLS} FROM reports WHERE post = $1 AND ${visible(includeBanned)} ORDER BY date DESC`,
            [post]
        );
    }

    async findByComment(db: Database, comment: number, includeBanned = false): Promise<ReportVO[]> {
        return db.query<ReportVO>(
            `SELECT ${COLS} FROM reports WHERE comment = $1 AND ${visible(includeBanned)} ORDER BY date DESC`,
            [comment]
        );
    }

    async findByConcert(db: Database, concert: number, includeBanned = false): Promise<ReportVO[]> {
        return db.query<ReportVO>(
            `SELECT ${COLS} FROM reports WHERE concert = $1 AND ${visible(includeBanned)} ORDER BY date DESC`,
            [concert]
        );
    }

    async insert(db: Database, vo: Omit<ReportVO, "id" | "date"> & { date?: Date }): Promise<number> {
        const row = await db.queryOne<{ id: number }>(
            `INSERT INTO reports (reporter, account, post, comment, concert, reason, date)
             VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7::timestamptz, CURRENT_TIMESTAMP)) ON CONFLICT DO NOTHING RETURNING id`,
            [vo.reporter, vo.account, vo.post, vo.comment, vo.concert, vo.reason, vo.date ?? null]
        );
        if (!row) throw new DuplicateError(`Couldn't create report: "${vo.reporter}" already reported that`);
        return row.id;
    }

    async delete(db: Database, id: number): Promise<boolean> {
        return await db.exec(`DELETE FROM reports WHERE id = $1`, [id]) > 0;
    }
}
