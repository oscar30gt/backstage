import type { PgTransaction } from "../database.ts";
import type { BeenDAO, BeenSearch, BeenStats, BeenVO, UserBeenSearch } from "../../../tables/been.ts";
import { concertNotBanned, userNotBanned } from "../utils/moderation.ts";


/** PostgreSQL implementation of `BeenDAO`. */
export class PgBeenDAO implements BeenDAO {

    // ---- Reads ----

    async find(t: PgTransaction, username: string, concert: number): Promise<BeenVO | null> {
        return t.queryOne<BeenVO>(`SELECT username, concert, rating FROM been WHERE username = $1 AND concert = $2`, [username, concert]);
    }

    async search(t: PgTransaction, search: BeenSearch): Promise<BeenVO[]> {
        return t.query<BeenVO>(
            `SELECT username, concert, rating FROM been
             WHERE concert = $1 AND ${userNotBanned("been.username")} AND ($2::text IS NULL OR username > $2)
             ORDER BY username LIMIT $3`,
            [search.concert, search.after, search.limit]
        );
    }

    async stats(t: PgTransaction, concert: number): Promise<BeenStats> {
        // avg skips the null ratings, and is null if all are
        const row = await t.queryOne<BeenStats>(
            `SELECT count(*) AS total, avg(rating)::float8 AS "avgRating" FROM been
             WHERE concert = $1 AND ${userNotBanned("been.username")}`,
            [concert]
        );
        return row!;
    }

    async searchByUser(t: PgTransaction, search: UserBeenSearch): Promise<BeenVO[]> {
        return t.query<BeenVO>(
            `SELECT username, concert, rating FROM been
             WHERE username = $1 AND ${concertNotBanned("been.concert")} AND ($2::bigint IS NULL OR concert > $2)
             ORDER BY concert LIMIT $3`,
            [search.username, search.after, search.limit]
        );
    }

    async countByUser(t: PgTransaction, username: string): Promise<number> {
        const row = await t.queryOne<{ count: number }>(
            `SELECT count(*) FROM been WHERE username = $1 AND ${concertNotBanned("been.concert")}`,
            [username]
        );
        return row!.count;
    }

    // ---- Writes ----

    async insert(t: PgTransaction, vo: BeenVO): Promise<boolean> {
        return await t.exec(
            `INSERT INTO been (username, concert, rating) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
            [vo.username, vo.concert, vo.rating]
        ) > 0;
    }

    async delete(t: PgTransaction, username: string, concert: number): Promise<boolean> {
        return await t.exec(`DELETE FROM been WHERE username = $1 AND concert = $2`, [username, concert]) > 0;
    }
}
