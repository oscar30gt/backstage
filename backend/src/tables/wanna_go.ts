import type { Database } from "../lib/database.ts";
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
export interface WannaGoDAO {
   
    /** Lists the concerts a user wants to go to, most recent first */
    findByUser(db: Database, who: string, includeBanned?: boolean): Promise<WannaGoVO[]>;

    /** Lists the users who want to go to a concert, most recent first */
    findByConcert(db: Database, concert: number, includeBanned?: boolean): Promise<WannaGoVO[]>;

    /** Checks whether a user wants to go to a concert */
    exists(db: Database, who: string, concert: number, includeBanned?: boolean): Promise<boolean>;

    /**
     * Marks a concert as wanted by a user. date defaults to the current time.
     * @throws DuplicateError if the concert is already marked as wanted
     */
    insert(db: Database, vo: Omit<WannaGoVO, "date"> & { date?: Date }): Promise<void>;

    /**
     * Unmarks a concert as wanted by a user.
     * @returns whether it was marked
     */
    delete(db: Database, who: string, concert: number): Promise<boolean>;
}

/**
 * The DAO for the "wanna_go" table: the instance to import and use.
 * Backed by PostgreSQL (see {@link PgWannaGoDAO}).
 */
export const WannaGoDAO: WannaGoDAO = new PgWannaGoDAO();
