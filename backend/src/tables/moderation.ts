import type { Database } from "../lib/database.ts";
import { PgModerationDAO } from "./impl/postgres/moderation.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "moderation" table.
 *
 * Moderation flags, set by admins only. Users without a row are normal users
 * (neither admin nor banned).
 *
 * | Column   | Type | Constraints                 |
 * | -------- | ---- | --------------------------- |
 * | username | text | Primary, FK users(username) |
 * | is_admin | bool | Default false               |
 * | banned   | bool | Default false               |
 */
export type ModerationVO = {

    /** Username of the moderated user (PK, FK) */
    username: string;

    /** Indicates if the user is an administrator */
    isAdmin: boolean;

    /** Indicates if the user has been banned by an administrator */
    banned: boolean;
}


// ------- Data Access Object (DAO) ----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "moderation" table.
 * Lists are sorted by username.
 */
export interface ModerationDAO {
    
    /** Finds the moderation flags of a user, or null if the user has none (normal user) */
    findByUsername(db: Database, username: string): Promise<ModerationVO | null>;

    /** Lists all moderation rows */
    findAll(db: Database): Promise<ModerationVO[]>;

    /** Lists the admins */
    findAdmins(db: Database): Promise<ModerationVO[]>;

    /** Lists the banned users */
    findBanned(db: Database): Promise<ModerationVO[]>;

    /** Checks whether a user is an admin */
    isAdmin(db: Database, username: string): Promise<boolean>;

    /** Checks whether a user is banned */
    isBanned(db: Database, username: string): Promise<boolean>;

    /**
     * Inserts the moderation flags of a user. The user must already exist. Admins only.
     * @throws DuplicateError if the user already has moderation flags
     */
    insert(db: Database, vo: ModerationVO): Promise<void>;

    /**
     * Updates the moderation flags of a user, identified by its username. Admins only.
     * @returns whether the user had a moderation row
     */
    update(db: Database, vo: ModerationVO): Promise<boolean>;

    /** Makes a user admin or not, creating its moderation row if needed. Admins only. */
    setAdmin(db: Database, username: string, isAdmin: boolean): Promise<void>;

    /** Bans or unbans a user, creating its moderation row if needed. Admins only. */
    setBanned(db: Database, username: string, banned: boolean): Promise<void>;

    /**
     * Deletes the moderation flags of a user, making it a normal user. Admins only.
     * @returns whether the user had a moderation row
     */
    delete(db: Database, username: string): Promise<boolean>;
}

/**
 * The DAO for the "moderation" table: the instance to import and use.
 * Backed by PostgreSQL (see {@link PgModerationDAO}).
 */
export const ModerationDAO: ModerationDAO = new PgModerationDAO();
