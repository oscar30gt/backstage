import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { WannaGoDAO } from "../../wanna_go.ts";


/** PostgreSQL implementation of `WannaGoDAO`. */
export class PgWannaGoDAO implements WannaGoDAO {

    // ---- Reads ----

    async exists(db: Database, who: string, concert: number): Promise<boolean> {
        return await db.queryOne(`SELECT 1 FROM wanna_go WHERE who = $1 AND concert = $2`, [who, concert]) !== null;
    }

    // ---- Writes ----

    async insert(db: Database, who: string, concert: number): Promise<void> {
        const created = await db.exec(`INSERT INTO wanna_go (who, concert) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [who, concert]);
        if (created === 0) throw new DuplicateError(`"${who}" already wants to go to concert ${concert}`);
    }

    async delete(db: Database, who: string, concert: number): Promise<boolean> {
        return await db.exec(`DELETE FROM wanna_go WHERE who = $1 AND concert = $2`, [who, concert]) > 0;
    }
}
