import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { FollowingDAO } from "../../following.ts";


/** PostgreSQL implementation of `FollowingDAO`. */
export class PgFollowingDAO implements FollowingDAO {

    // ---- Reads ----

    async exists(db: Database, follower: string, followed: string): Promise<boolean> {
        return await db.queryOne(`SELECT 1 FROM following WHERE follower = $1 AND followed = $2`, [follower, followed]) !== null;
    }

    // ---- Writes ----

    async insert(db: Database, follower: string, followed: string): Promise<void> {
        const created = await db.exec(
            `INSERT INTO following (follower, followed) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [follower, followed]
        );
        if (created === 0) throw new DuplicateError(`"${follower}" already follows "${followed}"`);
    }

    async delete(db: Database, follower: string, followed: string): Promise<boolean> {
        return await db.exec(`DELETE FROM following WHERE follower = $1 AND followed = $2`, [follower, followed]) > 0;
    }
}
