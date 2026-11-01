import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { LikeDAO } from "../../likes.ts";


/** PostgreSQL implementation of `LikeDAO`. */
export class PgLikeDAO implements LikeDAO {

    // ---- Reads ----

    async exists(db: Database, username: string, post: number): Promise<boolean> {
        return await db.queryOne(`SELECT 1 FROM likes WHERE username = $1 AND post = $2`, [username, post]) !== null;
    }

    // ---- Writes ----

    async insert(db: Database, username: string, post: number): Promise<void> {
        const created = await db.exec(`INSERT INTO likes (username, post) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [username, post]);
        if (created === 0) throw new DuplicateError(`"${username}" already likes post ${post}`);
    }

    async delete(db: Database, username: string, post: number): Promise<boolean> {
        return await db.exec(`DELETE FROM likes WHERE username = $1 AND post = $2`, [username, post]) > 0;
    }
}
