import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { BeenDAO, BeenVO } from "../../been.ts";


/** PostgreSQL implementation of `BeenDAO`. */
export class PgBeenDAO implements BeenDAO {

    // ---- Reads ----

    async find(db: Database, username: string, concert: number): Promise<BeenVO | null> {
        return db.queryOne<BeenVO>(`SELECT username, concert, rating FROM been WHERE username = $1 AND concert = $2`, [username, concert]);
    }

    // ---- Writes ----

    async insert(db: Database, vo: BeenVO): Promise<void> {
        const created = await db.exec(
            `INSERT INTO been (username, concert, rating) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
            [vo.username, vo.concert, vo.rating]
        );
        if (created === 0) throw new DuplicateError(`"${vo.username}" already has been to concert ${vo.concert}`);
    }

    async delete(db: Database, username: string, concert: number): Promise<boolean> {
        return await db.exec(`DELETE FROM been WHERE username = $1 AND concert = $2`, [username, concert]) > 0;
    }
}
