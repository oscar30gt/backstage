// Helpers to run code against the test database.
// Connections act as RLS_ROLE (see vitest.config.ts), so policies apply.

import { afterAll } from "vitest";
import { Database } from "../../src/database.ts";

// The app pool keeps its connections open: close them after each test file
afterAll(() => Database.end());

const ROLLBACK = new Error("rollback");

/**
 * Like Database.asUser, but always rolls the transaction back, so tests never
 * change the seed data and are independent of each other.
 */
export async function asUser<T>(userId: string | null, work: (db: Database) => Promise<T>): Promise<T> {
    let result!: T;
    await Database.asUser(userId, async db => {
        result = await work(db);
        throw ROLLBACK;
    }).catch(e => {
        if (e !== ROLLBACK) throw e;
    });
    return result;
}

/** Like asUser, as an anonymous user */
export const asAnonymous = <T>(work: (db: Database) => Promise<T>): Promise<T> => asUser(null, work);

/** Like asAnonymous, as postgres, which bypasses RLS. Only to inspect the database. */
export const asPostgres = <T>(work: (db: Database) => Promise<T>): Promise<T> =>
    asAnonymous(async db => {
        await db.exec("SET LOCAL ROLE postgres");
        return work(db);
    });

/** Changes the user of the current transaction, to try something as another user */
export async function switchUser(db: Database, userId: string | null): Promise<void> {
    await db.query("SELECT set_config('app.user_id', $1, true)", [userId ?? ""]);
}

/** Error thrown when a new or changed row does not pass a policy's WITH CHECK */
export const RLS_ERROR = /new row violates row-level security policy/;
