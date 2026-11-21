import type { PgTransaction } from "../database.ts";
import type { LikeDAO } from "../../../tables/likes.ts";


/** PostgreSQL implementation of `LikeDAO`. */
export class PgLikeDAO implements LikeDAO {

    // ---- Reads ----

    async exists(t: PgTransaction, username: string, post: number): Promise<boolean> {
        return await t.queryOne(`SELECT 1 FROM likes WHERE username = $1 AND post = $2`, [username, post]) !== null;
    }

    // ---- Writes ----

    async insert(t: PgTransaction, username: string, post: number): Promise<boolean> {
        return await t.exec(`INSERT INTO likes (username, post) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [username, post]) > 0;
    }

    async delete(t: PgTransaction, username: string, post: number): Promise<boolean> {
        return await t.exec(`DELETE FROM likes WHERE username = $1 AND post = $2`, [username, post]) > 0;
    }
}
