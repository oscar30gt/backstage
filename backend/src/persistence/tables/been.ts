import type { Transaction } from "../database.ts";
import { PgBeenDAO } from "../impl/postgres/tables/been.ts";


// -------- Value Object (VO) interface --------------------------------------------------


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

/** The marks of a user, one page at a time */
export type UserBeenSearch = {

    /** Username of the user */
    username: string;

    /** Maximum number of marks in the page */
    limit: number;

    /** ID of the concert after which the page starts, or null for the first page */
    after: number | null;
}

/** Summary of the marks on a concert, on every page */
export type BeenStats = {

    /** Number of users that have been to the concert */
    total: number;

    /** Average of the ratings, leaving out the marks without one, or null if there are none */
    avgRating: number | null;
}


// -------- Data Access Object (DAO) -----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "been" table.
 * Lists and summaries hide the marks of banned users.
 */
export interface BeenDAO {

    // ---- Reads ----

    /** Finds the mark of a user on a concert, or null if there is none */
    find(t: Transaction, username: string, concert: number): Promise<BeenVO | null>;

    /**
     * Lists the marks on a concert sorted by username, one page at a time.
     * @returns the list of marks
     */
    search(t: Transaction, search: BeenSearch): Promise<BeenVO[]>;

    /**
     * Counts the marks on a concert and averages their ratings, on every page.
     * @returns the number of marks and the average rating
     */
    stats(t: Transaction, concert: number): Promise<BeenStats>;

    /**
     * Lists the marks of a user sorted by concert, one page at a time. Those on the concerts of banned artists are hidden.
     * @returns the list of marks
     */
    searchByUser(t: Transaction, search: UserBeenSearch): Promise<BeenVO[]>;

    /**
     * Counts the marks of a user, on every page. Those on the concerts of banned artists are not counted.
     * @returns the number of marks
     */
    countByUser(t: Transaction, username: string): Promise<number>;

    // ---- Writes ----

    /**
     * Marks that a user has been to a concert.
     * @returns true if inserted, false if the user already marked it
     */
    insert(t: Transaction, vo: BeenVO): Promise<boolean>;

    /**
     * Removes the mark of a user on a concert.
     * @returns true if deleted, false if the user has not marked it
     */
    delete(t: Transaction, username: string, concert: number): Promise<boolean>;
}


// -------- DAO implementation -----------------------------------------------------------


export const BeenDAO: BeenDAO = new PgBeenDAO();
