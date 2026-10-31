// Superuser access to the local Postgres, shared by the global setup and the test databases.

import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";

/** The roles created by database/src/init/roles.sql */
export const ROLES = ["backstage_app", "backstage_dev"];

/** Each test file works on the database named after it, e.g. BACKSTAGE-TEST-api-users */
export const TEST_DATABASE_PREFIX = "BACKSTAGE-TEST-";

/**
 * Connection string of the local superuser.
 * @param database the database to connect to
 */
export function adminUrl(database = "postgres"): string {
    const password = process.env.LOCAL_POSTGRES_SUPERUSER_PASSWORD;
    if (!password) throw new Error("Set LOCAL_POSTGRES_SUPERUSER_PASSWORD in tests/.env");
    return `postgresql://postgres:${encodeURIComponent(password)}@localhost:5432/${encodeURIComponent(database)}`;
}

/**
 * Runs `work` on a superuser connection to `database`, closed afterwards.
 * @returns what `work` returns
 */
export async function withAdmin<T>(database: string, work: (admin: Client) => Promise<T>): Promise<T> {
    const admin = new Client(adminUrl(database));
    await admin.connect();
    try {
        return await work(admin);
    } finally {
        await admin.end();
    }
}

/** Reads one of the database scripts, by its path inside database/src */
export const sqlScript = (path: string): string =>
    readFileSync(new URL(`../../../database/src/${path}`, import.meta.url), "utf8");

/** Quotes an identifier, so names like BACKSTAGE-TEST-seed keep their case and hyphens */
export const quote = (identifier: string): string => `"${identifier.replaceAll('"', '""')}"`;

/** The name of the database of a test file, given its import.meta.url */
export const testDatabaseName = (fileUrl: string): string =>
    TEST_DATABASE_PREFIX + basename(fileURLToPath(fileUrl), ".test.ts");

/** The names of the test databases that exist */
export async function testDatabases(admin: Client): Promise<string[]> {
    const { rows } = await admin.query<{ datname: string }>(
        `SELECT datname FROM pg_database WHERE starts_with(datname, $1)`, [TEST_DATABASE_PREFIX]
    );
    return rows.map(r => r.datname);
}
