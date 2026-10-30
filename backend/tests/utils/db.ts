// Helpers to run the tests through the app's Database class.
// Every sequence is rolled back, so tests start on empty tables and never change the database.

import { Database } from "../../src/lib/database.ts";

const ROLLBACK = new Error("rollback");

/**
 * Runs `work` as a sequence of requests in one transaction, always rolled back.
 * @returns what `work` returns
 */
export async function sequence<T>(work: (db: Database) => Promise<T>): Promise<T> {
    let result!: T;
    await Database.transaction(async db => {
        result = await work(db);
        throw ROLLBACK;
    }).catch(e => {
        if (e !== ROLLBACK) throw e;
    });
    return result;
}
