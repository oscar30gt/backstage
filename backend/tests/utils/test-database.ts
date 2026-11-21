// The database of a test file: created from scratch before its tests and dropped after them.
//
// Each file works on its own database (BACKSTAGE-TEST-<file>), so the files run in parallel.
// The database is built like a real one: init/schemas.sql, then ddl.sql and genre_affinity.sql (and seed.sql if asked).
// The app connects as postgres but works as backstage_dev on sisinf_dev, with the same privileges as in production.
//
// If the database already exists, it was left by a run that crashed: it is dropped and built again.

import { afterAll, beforeAll, beforeEach, inject } from "vitest";
import { Client, type QueryResult } from "pg";
import { Database } from "../../src/persistence/database.ts";
import { adminUrl, quote, sqlScript, testDatabaseName, withAdmin } from "./admin.ts";

export type Schema = "sisinf_dev" | "sisinf_app";

export type TestDatabaseOptions = {

    /** Schemas whose tables ddl.sql creates. Default: only sisinf_dev, the one the app uses */
    schemas?: Schema[];

    /** Whether seed.sql fills sisinf_dev. Default: false */
    seed?: boolean;

    /** Whether the tables of sisinf_dev are emptied before every test. Default: true, unless seeded */
    reset?: boolean;
};

/** The database of a test file, returned by `useTestDatabase` */
export type TestDatabase = {

    /** Name of the database */
    readonly name: string;

    /** A superuser connection to the database, open while its tests run */
    readonly admin: Client;

    /** The rows returned by the last statement of seed.sql (its verification table), if seeded */
    readonly seedOutput: Record<string, unknown>[];
};

/** Connection string the app uses: postgres, acting as backstage_dev on sisinf_dev */
const appUrl = (database: string): string =>
    `${adminUrl(database)}?options=${encodeURIComponent("-c role=backstage_dev -c search_path=sisinf_dev,extensions,public")}`;

/**
 * Creates the database of the test file before its tests and drops it after them.
 * Call it once, at the top of the file.
 * @param fileUrl the `import.meta.url` of the test file, which names the database
 */
export function useTestDatabase(fileUrl: string, options: TestDatabaseOptions = {}): TestDatabase {
    const { schemas = ["sisinf_dev"], seed = false, reset = !seed } = options;
    const name = testDatabaseName(fileUrl);

    /** Whether the tests of the file are skipped, because the roles existed before the run */
    let skipped = false;
    let created = false;
    let admin: Client | null = null;
    let seedOutput: Record<string, unknown>[] = [];
    let tables: string[] = [];

    beforeAll(async () => {
        if (inject("skipAll")) {
            skipped = true;
            return;
        }

        await withAdmin("postgres", async server => {
            await server.query(`DROP DATABASE IF EXISTS ${quote(name)} WITH (FORCE)`);
            await server.query(`CREATE DATABASE ${quote(name)}`);
            created = true;
        });

        admin = new Client(adminUrl(name));
        await admin.connect();
        await admin.query(sqlScript("init/schemas.sql"));
        for (const schema of schemas) {
            await admin.query(`SET search_path TO ${schema}, extensions`);
            await admin.query(sqlScript("ddl.sql"));
            await admin.query(sqlScript("genre_affinity.sql"));
        }
        await admin.query(`SET search_path TO sisinf_dev, extensions`);
        if (seed) {
            // A script with several statements returns one result per statement
            const results = await admin.query(sqlScript("seed.sql")) as unknown as QueryResult[];
            seedOutput = results[results.length - 1].rows;
        }

        const { rows } = await admin.query<{ tablename: string }>(`SELECT tablename FROM pg_tables WHERE schemaname = 'sisinf_dev'`);
        tables = rows.map(r => r.tablename);

        process.env.DATABASE_URL = appUrl(name);
    });

    beforeEach(async context => {
        if (skipped) return context.skip("the roles already exist (see the warning above)");
        if (reset) await admin!.query(`TRUNCATE ${tables.join(", ")} RESTART IDENTITY CASCADE`);
    });

    afterAll(async () => {
        await Database.end();
        await admin?.end();
        if (created) await withAdmin("postgres", server => server.query(`DROP DATABASE ${quote(name)} WITH (FORCE)`));
    });

    return {
        name,
        get admin() {
            if (!admin) throw new Error(`The database ${name} is not ready`);
            return admin;
        },
        get seedOutput() {
            return seedOutput;
        },
    };
}
