import { PgWannaGoDAO } from "./impl/postgres/wanna_go.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "wanna_go" table.
 *
 * Concerts a user wants to go to.
 *
 * | Column  | Type        | Constraints                 |
 * | ------- | ----------- | --------------------------- |
 * | who     | text        | Primary, FK users(username) |
 * | concert | int8        | Primary, FK concerts(id)    |
 * | date    | timestamptz | Default CURRENT_TIMESTAMP   |
 */
export type WannaGoVO = {

    /** Username of the user who wants to go (PK, FK) */
    who: string;

    /** ID of the concert (PK, FK) */
    concert: number;

    /** When the user marked the concert */
    date: Date;
}


// ------- Data Access Object (DAO) ----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "wanna_go" table.
 * Reads hide banned users and their content, unless includeBanned is true.
 */
export interface WannaGoDAO {}

/**
 * The DAO for the "wanna_go" table: the instance to import and use.
 * Backed by PostgreSQL (see `PgWannaGoDAO`).
 */
export const WannaGoDAO: WannaGoDAO = new PgWannaGoDAO();
