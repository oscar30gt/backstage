import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { WannaGoDAO, WannaGoVO } from "../../wanna_go.ts";
import { hideBanned, concertNotBanned, userNotBanned } from "../../../utils/moderation.ts";


/** Columns of the "wanna_go" table */
const COLS = "who, concert, date";

/** Hides banned users and the concerts of posts by banned artists */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, userNotBanned("wanna_go.who"), concertNotBanned("wanna_go.concert"));

/** PostgreSQL implementation of {@link WannaGoDAO}. */
export class PgWannaGoDAO implements WannaGoDAO {

    async findByUser(db: Database, who: string, includeBanned = false): Promise<WannaGoVO[]> {
        return db.query<WannaGoVO>(
            `SELECT ${COLS} FROM wanna_go WHERE who = $1 AND ${visible(includeBanned)} ORDER BY date DESC`,
            [who]
        );
    }

    async findByConcert(db: Database, concert: number, includeBanned = false): Promise<WannaGoVO[]> {
        return db.query<WannaGoVO>(
            `SELECT ${COLS} FROM wanna_go WHERE concert = $1 AND ${visible(includeBanned)} ORDER BY date DESC`,
            [concert]
        );
    }

    async exists(db: Database, who: string, concert: number, includeBanned = false): Promise<boolean> {
        const row = await db.queryOne<{ exists: boolean }>(
            `SELECT EXISTS (SELECT 1 FROM wanna_go
                            WHERE who = $1 AND concert = $2 AND ${visible(includeBanned)}) AS exists`,
            [who, concert]
        );
        return row!.exists;
    }

    async insert(db: Database, vo: Omit<WannaGoVO, "date"> & { date?: Date }): Promise<void> {
        const created = await db.exec(
            `INSERT INTO wanna_go (who, concert, date)
             VALUES ($1, $2, COALESCE($3::timestamptz, CURRENT_TIMESTAMP))
             ON CONFLICT DO NOTHING`,
            [vo.who, vo.concert, vo.date ?? null]
        );
        if (created === 0) throw new DuplicateError(`Couldn't mark concert ${vo.concert} as wanted: "${vo.who}" already did`);
    }

    async delete(db: Database, who: string, concert: number): Promise<boolean> {
        return await db.exec(`DELETE FROM wanna_go WHERE who = $1 AND concert = $2`, [who, concert]) > 0;
    }
}
