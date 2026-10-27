// Preamble, imported first by every test file. Connected as backstage_tests (.tests.env),
// it rebuilds the tables of sisinf_tests before the file's tests and drops them after.
// Roles and schemas (database/src/init) must already exist.

import { readFileSync } from "node:fs";
import { afterAll, beforeAll } from "vitest";
import { Database } from "../../src/lib/database.ts";
import { SCHEMA, TESTS_ROLE } from "./constants.ts";

/** Reads one of the database scripts, by its path inside database/src */
const sqlScript = (path: string): string =>
    readFileSync(new URL(`../../../database/src/${path}`, import.meta.url), "utf8");

beforeAll(() => Database.asAnonymous(async db => {
    // The role and schema come from the connection: check them, never change them
    const { role, schema } = (await db.queryOne<{ role: string; schema: string | null }>(
        "SELECT current_user AS role, current_schema() AS schema"
    ))!;
    if (role !== TESTS_ROLE || schema !== SCHEMA) {
        throw new Error(`Tests must connect as ${TESTS_ROLE} on ${SCHEMA}, not as ${role} on ${schema} (see .tests.env)`);
    }

    // A previous run may have left tables behind
    await db.exec(sqlScript("drop.sql"));
    await db.exec(sqlScript("tables/ddl.sql"));
    await db.exec(sqlScript("tables/policies.sql"));
}));

afterAll(async () => {
    try {
        await Database.asAnonymous(db => db.exec(sqlScript("drop.sql")));
    } finally {
        await Database.end();
    }
});
