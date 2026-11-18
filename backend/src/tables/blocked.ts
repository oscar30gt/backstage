import type { Database } from "../lib/database.ts";
import { PgBlockedDAO } from "./impl/postgres/blocked.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "blocked" table.
 *
 * Users blocking other users (N:M between users and users).
 * A user cannot block themselves.
 *
 * | Column        | Type        | Constraints                 |
 * | ------------- | ----------- | --------------------------- |
 * | username      | text        | Primary, FK users(username) |
 * | blocked       | text        | Primary, FK users(username) |
 * | creation_date | timestamptz | Default CURRENT_TIMESTAMP   |
 */
export type BlockedVO = {

    /** Username of the user who blocks (PK, FK) */
    username: string;

    /** Username of the blocked user (PK, FK) */
    blocked: string;

    /** When the user blocked the other one */
    creationDate: Date;
}


// ------- Data Access Object (DAO) ----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "blocked" table.
 * The lists of blocked users are read through `UserDAO.search` (blockedBy). The other DAOs hide
 * the content of blocks with the conditions of `utils/moderation.ts` (`notBlockedBy`, `notBlockedEither`).
 */
export interface BlockedDAO {

    // ---- Reads ----

    /** Whether a user blocks another one */
    exists(db: Database, username: string, blocked: string): Promise<boolean>;

    // ---- Writes ----

    /**
     * Makes a user block another one, from now on. The follows between both, in either direction, are removed.
     * @returns true if inserted, false if the user already blocks the other one
     */
    insert(db: Database, username: string, blocked: string): Promise<boolean>;

    /**
     * Makes a user stop blocking another one.
     * @returns true if deleted, false if the user does not block the other one
     */
    delete(db: Database, username: string, blocked: string): Promise<boolean>;
}

/**
 * The DAO for the "blocked" table: the instance to import and use.
 * Backed by PostgreSQL (see `PgBlockedDAO`).
 */
export const BlockedDAO: BlockedDAO = new PgBlockedDAO();
