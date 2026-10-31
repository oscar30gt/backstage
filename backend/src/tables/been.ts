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
export interface BeenDAO {}

/**
 * The DAO for the "been" table: the instance to import and use.
 * Backed by PostgreSQL (see `PgBeenDAO`).
 */
export const BeenDAO: BeenDAO = new PgBeenDAO();
