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


// ------- Data Access Object (DAO) ----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "been" table.
 */
export interface BeenDAO {

    // ---- Reads ----

    /** Finds the mark of a user on a concert, or null if there is none */
    find(db: Database, username: string, concert: number): Promise<BeenVO | null>;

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
