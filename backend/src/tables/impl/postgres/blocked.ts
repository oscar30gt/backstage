import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { BlockedDAO } from "../../blocked.ts";


/** PostgreSQL implementation of `BlockedDAO`. */
export class PgBlockedDAO implements BlockedDAO {

    // ---- Reads ----

    async exists(db: Database, username: string, blocked: string): Promise<boolean> {
        return await db.queryOne(`SELECT 1 FROM blocked WHERE username = $1 AND blocked = $2`, [username, blocked]) !== null;
    }

    // ---- Writes ----

    async insert(db: Database, username: string, blocked: string): Promise<void> {
        const created = await db.exec(
            `INSERT INTO blocked (username, blocked) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [username, blocked]
        );
        if (created === 0) throw new DuplicateError(`"${username}" already blocks "${blocked}"`);

        // Neither follows the other any more
        await db.exec(
            `DELETE FROM following WHERE (follower = $1 AND artist = $2) OR (follower = $2 AND artist = $1)`,
            [username, blocked]
        );
    }

    async delete(db: Database, username: string, blocked: string): Promise<boolean> {
        return await db.exec(`DELETE FROM blocked WHERE username = $1 AND blocked = $2`, [username, blocked]) > 0;
    }
}
