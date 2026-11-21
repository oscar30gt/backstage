import type { PgTransaction } from "../database.ts";
import type { BlockedDAO } from "../../../tables/blocked.ts";


/** PostgreSQL implementation of `BlockedDAO`. */
export class PgBlockedDAO implements BlockedDAO {

    // ---- Reads ----

    async exists(t: PgTransaction, username: string, blocked: string): Promise<boolean> {
        return await t.queryOne(`SELECT 1 FROM blocked WHERE username = $1 AND blocked = $2`, [username, blocked]) !== null;
    }

    // ---- Writes ----

    async insert(t: PgTransaction, username: string, blocked: string): Promise<boolean> {
        const created = await t.exec(
            `INSERT INTO blocked (username, blocked) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [username, blocked]
        );
        if (created === 0) return false;

        // Neither follows the other any more
        await t.exec(
            `DELETE FROM following WHERE (follower = $1 AND artist = $2) OR (follower = $2 AND artist = $1)`,
            [username, blocked]
        );
        return true;
    }

    async delete(t: PgTransaction, username: string, blocked: string): Promise<boolean> {
        return await t.exec(`DELETE FROM blocked WHERE username = $1 AND blocked = $2`, [username, blocked]) > 0;
    }
}
