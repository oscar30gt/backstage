import type { PgTransaction } from "../database.ts";
import type { FollowingDAO } from "../../../tables/following.ts";


/** PostgreSQL implementation of `FollowingDAO`. */
export class PgFollowingDAO implements FollowingDAO {

    // ---- Reads ----

    async exists(t: PgTransaction, follower: string, artist: string): Promise<boolean> {
        return await t.queryOne(`SELECT 1 FROM following WHERE follower = $1 AND artist = $2`, [follower, artist]) !== null;
    }

    // ---- Writes ----

    async insert(t: PgTransaction, follower: string, artist: string): Promise<boolean> {
        return await t.exec(
            `INSERT INTO following (follower, artist) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [follower, artist]
        ) > 0;
    }

    async delete(t: PgTransaction, follower: string, artist: string): Promise<boolean> {
        return await t.exec(`DELETE FROM following WHERE follower = $1 AND artist = $2`, [follower, artist]) > 0;
    }
}
