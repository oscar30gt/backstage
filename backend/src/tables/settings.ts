import type { Database } from "../database.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "settings" table.
 *
 * User settings, exactly one row per user (1:1).
 *
 * | Column | Type | Constraints                 |
 * | ------ | ---- | --------------------------- |
 * | owner  | text | Primary, FK users(username) |
 */
export interface SettingsVO {

    /** Username of the user these settings belong to (PK, FK) */
    owner: string;
}


// ------- Data Access Object (DAO) class -----------------------------------------------


/** Columns of the "settings" table */
const COLS = "owner";

/**
 * Data Access Object (DAO) for the "settings" table.
 * Utility class: every method is static and runs on the given connection.
 */

export interface SettingsDAO {
    findByOwner(db: Database, owner: string): Promise<SettingsVO | null>;
    insert(db: Database, vo: SettingsVO): Promise<void>;
    delete(db: Database, owner: string): Promise<boolean>;
}

class PgSettingsDAO implements SettingsDAO {

    /** Finds the settings of a user, or null if there are none */
    async findByOwner(db: Database, owner: string): Promise<SettingsVO | null> {
        return db.queryOne<SettingsVO>(`SELECT ${COLS} FROM settings WHERE owner = $1`, [owner]);
    }

    /** Inserts the settings of a user */
    async insert(db: Database, vo: SettingsVO): Promise<void> {
        await db.exec(`INSERT INTO settings (owner) VALUES ($1)`, [vo.owner]);
    }

    /**
     * Deletes the settings of a user.
     * @returns whether the settings existed
     */
    async delete(db: Database, owner: string): Promise<boolean> {
        return await db.exec(`DELETE FROM settings WHERE owner = $1`, [owner]) > 0;
    }
}

export const SettingsDAO: SettingsDAO = new PgSettingsDAO();
