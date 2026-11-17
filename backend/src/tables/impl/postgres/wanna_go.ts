import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { UserWannaGoSearch, WannaGoDAO, WannaGoSearch, WannaGoVO } from "../../wanna_go.ts";
import { concertNotBanned, userNotBanned } from "../../../utils/moderation.ts";


/** PostgreSQL implementation of `WannaGoDAO`. */
export class PgWannaGoDAO implements WannaGoDAO {

    // ---- Reads ----

    async exists(db: Database, username: string, concert: number): Promise<boolean> {
        return await db.queryOne(`SELECT 1 FROM wanna_go WHERE username = $1 AND concert = $2`, [username, concert]) !== null;
    }

    async search(db: Database, search: WannaGoSearch): Promise<WannaGoVO[]> {
        return db.query<WannaGoVO>(
            `SELECT username, concert, creation_date AS "creationDate" FROM wanna_go
             WHERE concert = $1 AND ${userNotBanned("wanna_go.username")} AND ($2::text IS NULL OR username > $2)
             ORDER BY username LIMIT $3`,
            [search.concert, search.after, search.limit]
        );
    }

    async count(db: Database, concert: number): Promise<number> {
        const row = await db.queryOne<{ count: number }>(
            `SELECT count(*) FROM wanna_go WHERE concert = $1 AND ${userNotBanned("wanna_go.username")}`,
            [concert]
        );
        return row!.count;
    }

    async searchByUser(db: Database, search: UserWannaGoSearch): Promise<WannaGoVO[]> {
        return db.query<WannaGoVO>(
            `SELECT username, concert, creation_date AS "creationDate" FROM wanna_go
             WHERE username = $1 AND ${concertNotBanned("wanna_go.concert")} AND ($2::bigint IS NULL OR concert > $2)
             ORDER BY concert LIMIT $3`,
            [search.username, search.after, search.limit]
        );
    }

    async countByUser(db: Database, username: string): Promise<number> {
        const row = await db.queryOne<{ count: number }>(
            `SELECT count(*) FROM wanna_go WHERE username = $1 AND ${concertNotBanned("wanna_go.concert")}`,
            [username]
        );
        return row!.count;
    }

    // ---- Writes ----

    async insert(db: Database, username: string, concert: number): Promise<void> {
        const created = await db.exec(`INSERT INTO wanna_go (username, concert) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [username, concert]);
        if (created === 0) throw new DuplicateError(`"${username}" already wants to go to concert ${concert}`);
    }

    async delete(db: Database, username: string, concert: number): Promise<boolean> {
        return await db.exec(`DELETE FROM wanna_go WHERE username = $1 AND concert = $2`, [username, concert]) > 0;
    }
}
