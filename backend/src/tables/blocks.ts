import type { Database } from "../lib/database.ts";
import { PgBlocksDAO } from "./impl/postgres/blocks.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "blocks" table.
 *
 * Users blocking other users (N:M between users and users).
 * A user cannot block themselves.
 *
 * | Column        | Type        | Constraints                  |
 * | ------------- | ----------- | ---------------------------- |
 * | blocker       | text        | Primary, FK users(username)  |
 * | blocked       | text        | Primary, FK users(username)  |
 * | creation_date | timestamptz | Default CURRENT_TIMESTAMP    |
 */
export type BlockVO = {

    /** Username of the user who blocks (PK, FK) */
    blocker: string;

    /** Username of the blocked user (PK, FK) */
    blocked: string;

    /** When the user blocked the other user */
    creationDate: Date;
}


// ------- Data Access Object (DAO) ----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "blocks" table.
 * The lists of blocked users can be read through `UserDAO.search` or `listBlocked`.
 */
export interface BlocksDAO {

    // ---- Reads ----

    /** Whether `blocker` has blocked `blocked` */
    exists(db: Database, blocker: string, blocked: string): Promise<boolean>;

    /** Whether either user has blocked the other (bidirectional check) */
    isEitherBlocked(db: Database, userA: string, userB: string): Promise<boolean>;

    // ---- Writes ----

    /**
     * Makes `blocker` block `blocked`, from now on, and removes any follow between them.
     * @throws DuplicateError if `blocker` already blocks `blocked`
     */
    insert(db: Database, blocker: string, blocked: string): Promise<void>;

    /**
     * Makes `blocker` unblock `blocked`.
     * @returns whether `blocker` had blocked `blocked`
     */
    delete(db: Database, blocker: string, blocked: string): Promise<boolean>;
}

/**
 * The DAO for the "blocks" table: the instance to import and use.
 * Backed by PostgreSQL (see `PgBlocksDAO`).
 */
export const BlocksDAO: BlocksDAO = new PgBlocksDAO();