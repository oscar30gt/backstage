import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { BeenDAO, BeenSearch, BeenStats, BeenVO, UserBeenSearch } from "../../been.ts";
import { concertNotBanned, userNotBanned } from "../../../utils/moderation.ts";


/** PostgreSQL implementation of `BeenDAO`. */
export class PgBeenDAO implements BeenDAO {

    // ---- Reads ----

    async find(db: Database, username: string, concert: number): Promise<BeenVO | null> {
        return db.queryOne<BeenVO>(`SELECT username, concert, rating FROM been WHERE username = $1 AND concert = $2`, [username, concert]);
    }

    async search(db: Database, search: BeenSearch): Promise<BeenVO[]> {
        return db.query<BeenVO>(
            `SELECT username, concert, rating FROM been
             WHERE concert = $1 AND ${userNotBanned("been.username")} AND ($2::text IS NULL OR username > $2)
             ORDER BY username LIMIT $3`,
            [search.concert, search.after, search.limit]
        );
    }

    async stats(db: Database, concert: number): Promise<BeenStats> {
        // avg skips the null ratings, and is null if all are
        const row = await db.queryOne<BeenStats>(
            `SELECT count(*) AS total, avg(rating)::float8 AS "avgRating" FROM been
             WHERE concert = $1 AND ${userNotBanned("been.username")}`,
            [concert]
        );
        return row!;
    }

    async searchByUser(db: Database, search: UserBeenSearch): Promise<BeenVO[]> {
        return db.query<BeenVO>(
            `SELECT username, concert, rating FROM been
             WHERE username = $1 AND ${concertNotBanned("been.concert")} AND ($2::bigint IS NULL OR concert > $2)
             ORDER BY concert LIMIT $3`,
            [search.username, search.after, search.limit]
        );
    }

    async countByUser(db: Database, username: string): Promise<number> {
        const row = await db.queryOne<{ count: number }>(
            `SELECT count(*) FROM been WHERE username = $1 AND ${concertNotBanned("been.concert")}`,
            [username]
        );
        return row!.count;
    }

    // ---- Writes ----

    async insert(db: Database, vo: BeenVO): Promise<void> {
        const created = await db.exec(
            `INSERT INTO been (username, concert, rating) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
            [vo.username, vo.concert, vo.rating]
        );
        if (created === 0) throw new DuplicateError(`"${vo.username}" already has been to concert ${vo.concert}`);
    }

    async delete(db: Database, username: string, concert: number): Promise<boolean> {
        return await db.exec(`DELETE FROM been WHERE username = $1 AND concert = $2`, [username, concert]) > 0;
    }
}
