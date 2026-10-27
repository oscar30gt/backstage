import type { Database } from "../lib/database.ts";
import { PgBeenDAO } from "./impl/postgres/been.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "been" table.
 *
 * Concerts a user has been to, with an optional 0-5 rating.
 *
 * | Column  | Type     | Constraints                 |
 * | ------- | -------- | --------------------------- |
 * | who     | text     | Primary, FK users(username) |
 * | concert | int8     | Primary, FK concerts(id)    |
 * | rating  | smallint | Nullable, between 0 and 5   |
 */
export type BeenVO = {

    /** Username of the user who went to the concert (PK, FK) */
    who: string;

    /** ID of the concert (PK, FK) */
    concert: number;

    /** User's rating of the concert, from 0 to 5 */
    rating: number | null;
}


// ------- Data Access Object (DAO) ----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "been" table.
 * Reads hide banned users and their content, unless includeBanned is true.
 */
export interface BeenDAO {
    
    /** Lists the concerts a user has been to, sorted by concert id */
    findByUser(db: Database, who: string, includeBanned?: boolean): Promise<BeenVO[]>;

    /** Lists the users who have been to a concert, sorted by username */
    findByConcert(db: Database, concert: number, includeBanned?: boolean): Promise<BeenVO[]>;

    /**
     * Marks a concert as attended by a user
     * @throws DuplicateError if the concert is already marked as attended
     */
    insert(db: Database, vo: BeenVO): Promise<void>;

    /**
     * Changes the rating a user gave to a concert.
     * @param rating from 0 to 5, or null to remove it
     * @returns whether the user has been to the concert
     */
    updateRating(db: Database, who: string, concert: number, rating: number | null): Promise<boolean>;

    /**
     * Unmarks a concert as attended by a user.
     * @returns whether it was marked
     */
    delete(db: Database, who: string, concert: number): Promise<boolean>;
}

/**
 * The DAO for the "been" table: the instance to import and use.
 * Backed by PostgreSQL (see {@link PgBeenDAO}).
 */
export const BeenDAO: BeenDAO = new PgBeenDAO();
