import type { PgTransaction } from "../database.ts";
import type { UserWannaGoSearch, WannaGoDAO, WannaGoSearch, WannaGoVO } from "../../../tables/wanna_go.ts";
import { concertNotBanned, userNotBanned } from "../utils/moderation.ts";


/** PostgreSQL implementation of `WannaGoDAO`. */
export class PgWannaGoDAO implements WannaGoDAO {

    // ---- Reads ----

    async exists(t: PgTransaction, username: string, concert: number): Promise<boolean> {
        return await t.queryOne(`SELECT 1 FROM wanna_go WHERE username = $1 AND concert = $2`, [username, concert]) !== null;
    }

    async search(t: PgTransaction, search: WannaGoSearch): Promise<WannaGoVO[]> {
        return t.query<WannaGoVO>(
            `SELECT username, concert, creation_date AS "creationDate" FROM wanna_go
             WHERE concert = $1 AND ${userNotBanned("wanna_go.username")} AND ($2::text IS NULL OR username > $2)
             ORDER BY username LIMIT $3`,
            [search.concert, search.after, search.limit]
        );
    }

    async count(t: PgTransaction, concert: number): Promise<number> {
        const row = await t.queryOne<{ count: number }>(
            `SELECT count(*) FROM wanna_go WHERE concert = $1 AND ${userNotBanned("wanna_go.username")}`,
            [concert]
        );
        return row!.count;
    }

    async searchByUser(t: PgTransaction, search: UserWannaGoSearch): Promise<WannaGoVO[]> {
        return t.query<WannaGoVO>(
            `SELECT username, concert, creation_date AS "creationDate" FROM wanna_go
             WHERE username = $1 AND ${concertNotBanned("wanna_go.concert")} AND ($2::bigint IS NULL OR concert > $2)
             ORDER BY concert LIMIT $3`,
            [search.username, search.after, search.limit]
        );
    }

    async countByUser(t: PgTransaction, username: string): Promise<number> {
        const row = await t.queryOne<{ count: number }>(
            `SELECT count(*) FROM wanna_go WHERE username = $1 AND ${concertNotBanned("wanna_go.concert")}`,
            [username]
        );
        return row!.count;
    }

    // ---- Writes ----

    async insert(t: PgTransaction, username: string, concert: number): Promise<boolean> {
        return await t.exec(`INSERT INTO wanna_go (username, concert) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [username, concert]) > 0;
    }

    async delete(t: PgTransaction, username: string, concert: number): Promise<boolean> {
        return await t.exec(`DELETE FROM wanna_go WHERE username = $1 AND concert = $2`, [username, concert]) > 0;
    }
}
