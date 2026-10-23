// Helpers to run the tests through the app's Database class.
// Every sequence is rolled back, so tests start on empty tables and never change the database.

import { Database } from "../../src/lib/database.ts";

const ROLLBACK = new Error("rollback");

/**
 * Runs `work` as a sequence of requests in one transaction, always rolled back.
 * It starts on behalf of `initialUser` (null = anonymous); switchUser changes it.
 * @returns what `work` returns
 */
export async function sequence<T>(work: (db: Database) => Promise<T>, initialUser: string | null = null): Promise<T> {
    let result!: T;
    await Database.asUser(initialUser, async db => {
        result = await work(db);
        // If work throws instead, the rollback already restores RLS
        await setRLS(db, true);
        throw ROLLBACK;
    }).catch(e => {
        if (e !== ROLLBACK) throw e;
    });
    return result;
}

/** Changes the user of the current transaction, as if another user made the next requests */
export async function switchUser(db: Database, userId: string | null): Promise<void> {
    await db.query("SELECT set_config('app.user_id', $1, true)", [userId ?? ""]);
}

/**
 * Forces RLS on every table (true), or stops forcing it (false): backstage_tests owns
 * the tables, so it then skips the policies. Turn it off only to create the rows a
 * test starts from, and back on before testing anything.
 */
export async function setRLS(db: Database, enabled: boolean): Promise<void> {
    await db.exec(`DO $$ DECLARE t record; BEGIN
        FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = current_schema() LOOP
            EXECUTE format('ALTER TABLE %I ${enabled ? "" : "NO "}FORCE ROW LEVEL SECURITY', t.tablename);
        END LOOP;
        END $$`);
}

/** Error thrown when a new or changed row does not pass a policy's WITH CHECK */
export const RLS_ERROR = /new row violates row-level security policy/;
