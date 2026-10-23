import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { SettingsDAO, SettingsVO } from "../../settings.ts";


/** Columns of the "settings" table */
const COLS = "owner";

/** PostgreSQL implementation of {@link SettingsDAO}. */
export class PgSettingsDAO implements SettingsDAO {

    async findByOwner(db: Database, owner: string): Promise<SettingsVO | null> {
        return db.queryOne<SettingsVO>(`SELECT ${COLS} FROM settings WHERE owner = $1`, [owner]);
    }

    async insert(db: Database, vo: SettingsVO): Promise<void> {
        const created = await db.exec(`INSERT INTO settings (owner) VALUES ($1)
             ON CONFLICT DO NOTHING`, [vo.owner]);
        if (created === 0) throw new DuplicateError(`Couldn't create settings of "${vo.owner}": the user already has them`);
    }

    async delete(db: Database, owner: string): Promise<boolean> {
        return await db.exec(`DELETE FROM settings WHERE owner = $1`, [owner]) > 0;
    }
}
