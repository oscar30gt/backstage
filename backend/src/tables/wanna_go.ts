import type { Database } from "../lib/database.ts";
import { PgWannaGoDAO } from "./impl/postgres/wanna_go.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "wanna_go" table.
 *
 * Concerts a user wants to go to.
 *
 * | Column        | Type        | Constraints                 |
 * | ------------- | ----------- | --------------------------- |
 * | username      | text        | Primary, FK users(username) |
 * | concert       | int8        | Primary, FK concerts(id)    |
 * | creation_date | timestamptz | Default CURRENT_TIMESTAMP   |
 */
export type WannaGoVO = {

    /** Username of the user who wants to go (PK, FK) */
    username: string;

    /** ID of the concert (PK, FK) */
    concert: number;

    /** When the user marked the concert */
    creationDate: Date;
}


// ------- Data Access Object (DAO) ----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "wanna_go" table.
 */
export interface WannaGoDAO {

    // ---- Reads ----

    /** Whether a user wants to go to a concert */
    exists(db: Database, username: string, concert: number): Promise<boolean>;

    // ---- Writes ----

    /**
     * Marks that a user wants to go to a concert, from now on.
     * @throws DuplicateError if the user already marked it
     */
    insert(db: Database, username: string, concert: number): Promise<void>;

    /**
     * Removes the mark of a user on a concert.
     * @returns whether the user had marked it
     */
    delete(db: Database, username: string, concert: number): Promise<boolean>;
}

/**
 * The DAO for the "wanna_go" table: the instance to import and use.
 * Backed by PostgreSQL (see `PgWannaGoDAO`).
 */
export const WannaGoDAO: WannaGoDAO = new PgWannaGoDAO();
