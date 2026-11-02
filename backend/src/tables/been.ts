import type { Database } from "../lib/database.ts";
import { PgBeenDAO } from "./impl/postgres/been.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "been" table.
 *
 * Concerts a user has been to, with an optional 1-5 rating.
 *
 * | Column   | Type     | Constraints                 |
 * | -------- | -------- | --------------------------- |
 * | username | text     | Primary, FK users(username) |
 * | concert  | int8     | Primary, FK concerts(id)    |
 * | rating   | smallint | Nullable, between 1 and 5   |
 */
export type BeenVO = {

    /** Username of the user who went to the concert (PK, FK) */
    username: string;

    /** ID of the concert (PK, FK) */
    concert: number;

    /** User's rating of the concert, from 1 to 5, or null if not rated */
    rating: number | null;
}


/** The marks on a concert, one page at a time */
export type BeenSearch = {

    /** ID of the concert */
    concert: number;

    /** Maximum number of marks in the page */
    limit: number;

    /** Username after which the page starts, or null for the first page */
    after: string | null;
}

/** Summary of the marks on a concert, on every page */
export type BeenStats = {

    /** Number of users that have been to the concert */
    total: number;

    /** Average of the ratings, leaving out the marks without one, or null if there are none */
    avgRating: number | null;
}


// ------- Data Access Object (DAO) ----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "been" table.
 * Lists and summaries hide the marks of banned users.
 */
export interface BeenDAO {

    // ---- Reads ----

    /** Finds the mark of a user on a concert, or null if there is none */
    find(db: Database, username: string, concert: number): Promise<BeenVO | null>;

    /**
     * Lists the marks on a concert sorted by username, one page at a time.
     * @returns the list of marks
     */
    search(db: Database, search: BeenSearch): Promise<BeenVO[]>;

    /**
     * Counts the marks on a concert and averages their ratings, on every page.
     * @returns the number of marks and the average rating
     */
    stats(db: Database, concert: number): Promise<BeenStats>;

    // ---- Writes ----

    /**
     * Marks that a user has been to a concert.
     * @throws DuplicateError if the user already marked it
     */
    insert(db: Database, vo: BeenVO): Promise<void>;

    /**
     * Removes the mark of a user on a concert.
     * @returns whether the user had marked it
     */
    delete(db: Database, username: string, concert: number): Promise<boolean>;
}

/**
 * The DAO for the "been" table: the instance to import and use.
 * Backed by PostgreSQL (see `PgBeenDAO`).
 */
export const BeenDAO: BeenDAO = new PgBeenDAO();
