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


/** The marks on a concert, one page at a time */
export type WannaGoSearch = {

    /** ID of the concert */
    concert: number;

    /** Maximum number of marks in the page */
    limit: number;

    /** Username after which the page starts, or null for the first page */
    after: string | null;
}


/** The marks of a user, one page at a time */
export type UserWannaGoSearch = {

    /** Username of the user */
    username: string;

    /** Maximum number of marks in the page */
    limit: number;

    /** ID of the concert after which the page starts, or null for the first page */
    after: number | null;
}


// ------- Data Access Object (DAO) ----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "wanna_go" table.
 * Lists and counts hide the marks of banned users.
 */
export interface WannaGoDAO {

    // ---- Reads ----

    /** Whether a user wants to go to a concert */
    exists(db: Database, username: string, concert: number): Promise<boolean>;

    /**
     * Lists the marks on a concert sorted by username, one page at a time.
     * @returns the list of marks
     */
    search(db: Database, search: WannaGoSearch): Promise<WannaGoVO[]>;

    /**
     * Counts the marks on a concert, on every page.
     * @returns the number of marks
     */
    count(db: Database, concert: number): Promise<number>;

    /**
     * Lists the marks of a user sorted by concert, one page at a time. Those on the concerts of banned artists are hidden.
     * @returns the list of marks
     */
    searchByUser(db: Database, search: UserWannaGoSearch): Promise<WannaGoVO[]>;

    /**
     * Counts the marks of a user, on every page. Those on the concerts of banned artists are not counted.
     * @returns the number of marks
     */
    countByUser(db: Database, username: string): Promise<number>;

    // ---- Writes ----

    /**
     * Marks that a user wants to go to a concert, from now on.
     * @returns true if inserted, false if the user already marked it
     */
    insert(db: Database, username: string, concert: number): Promise<boolean>;

    /**
     * Removes the mark of a user on a concert.
     * @returns true if deleted, false if the user has not marked it
     */
    delete(db: Database, username: string, concert: number): Promise<boolean>;
}

/**
 * The DAO for the "wanna_go" table: the instance to import and use.
 * Backed by PostgreSQL (see `PgWannaGoDAO`).
 */
export const WannaGoDAO: WannaGoDAO = new PgWannaGoDAO();
