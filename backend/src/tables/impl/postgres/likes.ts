import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { LikeDAO } from "../../likes.ts";


/** PostgreSQL implementation of `LikeDAO`. */
export class PgLikeDAO implements LikeDAO {

    // ---- Reads ----

    async exists(db: Database, liker: string, post: number): Promise<boolean> {
        return await db.queryOne(`SELECT 1 FROM likes WHERE liker = $1 AND liked = $2`, [liker, post]) !== null;
    }

    // ---- Writes ----

    async insert(db: Database, liker: string, post: number): Promise<void> {
        const created = await db.exec(`INSERT INTO likes (liker, liked) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [liker, post]);
        if (created === 0) throw new DuplicateError(`"${liker}" already likes post ${post}`);
    }

    async delete(db: Database, liker: string, post: number): Promise<boolean> {
        return await db.exec(`DELETE FROM likes WHERE liker = $1 AND liked = $2`, [liker, post]) > 0;
    }
}
