import type { Database } from "../database.ts";
import { PgSettingsDAO } from "./impl/postgres/settings.ts";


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


// ------- Data Access Object (DAO) ----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "settings" table.
 */
export interface SettingsDAO {
    /** Finds the settings of a user, or null if there are none */
    findByOwner(db: Database, owner: string): Promise<SettingsVO | null>;

    /**
     * Inserts the settings of a user
     * @throws DuplicateError if the user already has settings
     */
    insert(db: Database, vo: SettingsVO): Promise<void>;

    /**
     * Deletes the settings of a user.
     * @returns whether the settings existed
     */
    delete(db: Database, owner: string): Promise<boolean>;
}

/**
 * The DAO for the "settings" table: the instance to import and use.
 * Backed by PostgreSQL (see {@link PgSettingsDAO}).
 */
export const SettingsDAO: SettingsDAO = new PgSettingsDAO();
