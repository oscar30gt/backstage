import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { BlocksDAO } from "../../blocks.ts";


/** PostgreSQL implementation of `BlocksDAO`. */
export class PgBlocksDAO implements BlocksDAO {

    // ---- Reads ----

    async exists(db: Database, blocker: string, blocked: string): Promise<boolean> {
        return await db.queryOne(
            `SELECT 1 FROM blocks WHERE blocker = $1 AND blocked = $2`,
            [blocker, blocked]
        ) !== null;
    }

    async isEitherBlocked(db: Database, userA: string, userB: string): Promise<boolean> {
        return await db.queryOne(
            `SELECT 1 FROM blocks WHERE (blocker = $1 AND blocked = $2) OR (blocker = $2 AND blocked = $1)`,
            [userA, userB]
        ) !== null;
    }

    // ---- Writes ----

    async insert(db: Database, blocker: string, blocked: string): Promise<void> {
        const created = await db.exec(
            `INSERT INTO blocks (blocker, blocked) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [blocker, blocked]
        );
        if (created === 0) throw new DuplicateError(`"${blocker}" already blocks "${blocked}"`);

        // Automatically remove follows in either direction when blocking
        await db.exec(
            `DELETE FROM following WHERE (follower = $1 AND artist = $2) OR (follower = $2 AND artist = $1)`,
            [blocker, blocked]
        );
    }

    async delete(db: Database, blocker: string, blocked: string): Promise<boolean> {
        return await db.exec(
            `DELETE FROM blocks WHERE blocker = $1 AND blocked = $2`,
            [blocker, blocked]
        ) > 0;
    }
}