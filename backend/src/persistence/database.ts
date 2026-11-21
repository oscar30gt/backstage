import { PgDatabase } from "./impl/postgres/database.ts";


// -------- Transaction ------------------------------------------------------------------


/**
 * A transaction in progress, given by `Database.transaction` to the DAOs.
 * What it can do depends on the implementation.
 */
export interface Transaction { }


// -------- Database ---------------------------------------------------------------------


/**
 * Database interface for persistence operations. Its behavior
 * depends on the implementation.
 *
 * Usage:
 *
 *     const artist = await Database.transaction(t => ArtistDAO.findByUsername(t, username));
 *
 *     await Database.transaction(async t => {
 *         await UserDAO.setArtistRequest(t, username, null, false);
 *         await ArtistDAO.insert(t, artist);
 *     });
 */
export interface Database {

    /**
     * Runs `work` in a transaction.
     * It is committed if `work` succeeds and rolled back if it throws.
     * Data that cannot be stored throws a `DatabaseError` (see `errors.ts`).
     * @param work the function to run in the transaction, given the transaction
     * @returns what `work` returns
     */
    transaction<T>(work: (t: Transaction) => Promise<T>): Promise<T>;

    /**
     * Closes every connection.
     * Call it when the process is done with the database: open connections keep Node running,
     * and are lost if the database closes them. A later transaction opens new ones.
     */
    end(): Promise<void>;
}


// -------- Database implementation ------------------------------------------------------


export const Database: Database = PgDatabase;
