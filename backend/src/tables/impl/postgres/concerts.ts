import type { Database } from "../../../lib/database.ts";
import type { ConcertDAO, ConcertVO } from "../../concerts.ts";
import { hideBanned, postNotBanned } from "../../../utils/moderation.ts";


/** Columns of the "concerts" table */
const COLS = `id, post, venue, start_time AS "startTime", end_time AS "endTime",
              min_price AS "minPrice", max_price AS "maxPrice", tickets_url AS "ticketsUrl"`;

/** Hides the concerts of posts by banned artists */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, postNotBanned("concerts.post"));

/** PostgreSQL implementation of {@link ConcertDAO}. */
export class PgConcertDAO implements ConcertDAO {

    async findById(db: Database, id: number, includeBanned = false): Promise<ConcertVO | null> {
        return db.queryOne<ConcertVO>(
            `SELECT ${COLS} FROM concerts WHERE id = $1 AND ${visible(includeBanned)}`,
            [id]
        );
    }

    async findAll(db: Database, includeBanned = false): Promise<ConcertVO[]> {
        return db.query<ConcertVO>(`SELECT ${COLS} FROM concerts WHERE ${visible(includeBanned)} ORDER BY start_time`);
    }

    async findByPost(db: Database, post: number, includeBanned = false): Promise<ConcertVO[]> {
        return db.query<ConcertVO>(
            `SELECT ${COLS} FROM concerts WHERE post = $1 AND ${visible(includeBanned)} ORDER BY start_time`,
            [post]
        );
    }

    async insert(db: Database, vo: Omit<ConcertVO, "id">): Promise<number> {
        const row = await db.queryOne<{ id: number }>(
            `INSERT INTO concerts (post, venue, start_time, end_time, min_price, max_price, tickets_url)
             VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
            [vo.post, vo.venue, vo.startTime, vo.endTime, vo.minPrice, vo.maxPrice, vo.ticketsUrl]
        );
        return row!.id;
    }

    async update(db: Database, vo: ConcertVO): Promise<boolean> {
        const count = await db.exec(
            `UPDATE concerts SET post = $2, venue = $3, start_time = $4, end_time = $5,
                                 min_price = $6, max_price = $7, tickets_url = $8
             WHERE id = $1`,
            [vo.id, vo.post, vo.venue, vo.startTime, vo.endTime, vo.minPrice, vo.maxPrice, vo.ticketsUrl]
        );
        return count > 0;
    }

    async delete(db: Database, id: number): Promise<boolean> {
        return await db.exec(`DELETE FROM concerts WHERE id = $1`, [id]) > 0;
    }
}
