import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { BeenDAO, BeenVO } from "../../been.ts";


/** PostgreSQL implementation of `BeenDAO`. */
export class PgBeenDAO implements BeenDAO {

    // ---- Reads ----

    async find(db: Database, who: string, concert: number): Promise<BeenVO | null> {
        return db.queryOne<BeenVO>(`SELECT who, concert, rating FROM been WHERE who = $1 AND concert = $2`, [who, concert]);
    }

    // ---- Writes ----

    async insert(db: Database, vo: BeenVO): Promise<void> {
        const created = await db.exec(
            `INSERT INTO been (who, concert, rating) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
            [vo.who, vo.concert, vo.rating]
        );
        if (created === 0) throw new DuplicateError(`"${vo.who}" already has been to concert ${vo.concert}`);
    }

    async delete(db: Database, who: string, concert: number): Promise<boolean> {
        return await db.exec(`DELETE FROM been WHERE who = $1 AND concert = $2`, [who, concert]) > 0;
    }
}
