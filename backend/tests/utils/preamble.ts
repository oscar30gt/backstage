// Preamble (vitest globalSetup): rebuilds the local test database before the tests run.
// It connects as postgres (see vitest.config.ts) and runs everything in one transaction.
// 01_roles.sql and 02_schemas.sql are Supabase specific: a local equivalent is used instead.

import { readFileSync } from "node:fs";
import { Database } from "../../src/database.ts";
import { RLS_ROLE, SCHEMA, SEARCH_PATH } from "./constants.ts";

/** Reads one of the original setup scripts */
const script = (name: string): string =>
    readFileSync(new URL(`../../../database/src/setup/${name}`, import.meta.url), "utf8");

export default async function preamble(): Promise<void> {
    await Database.asAnonymous(async db => {
        // Drop every table
        await db.exec(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE`);

        // Role the tests act as: no superuser, cannot bypass RLS. Roles are global, so create it once.
        await db.exec(`
            DO $$ BEGIN
                IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${RLS_ROLE}') THEN
                    CREATE ROLE ${RLS_ROLE} NOLOGIN NOSUPERUSER NOBYPASSRLS NOINHERIT;
                END IF;
            END $$`);

        // Schema, and PostGIS in "extensions" as in Supabase
        await db.exec(`CREATE SCHEMA ${SCHEMA}`);
        await db.exec(`CREATE SCHEMA IF NOT EXISTS extensions`);
        await db.exec(`CREATE EXTENSION IF NOT EXISTS postgis SCHEMA extensions`);
        await db.exec(`SET LOCAL search_path TO ${SEARCH_PATH}`);

        // Original scripts, untouched
        await db.exec(script("03_ddl.sql"));
        await db.exec(script("04_policies.sql"));

        // The role can only read and write rows, like backstage_app
        await db.exec(`
            GRANT USAGE ON SCHEMA ${SCHEMA}, extensions TO ${RLS_ROLE};
            GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA ${SCHEMA} TO ${RLS_ROLE};
            GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA ${SCHEMA} TO ${RLS_ROLE};`);

        // Loaded as postgres, which bypasses RLS
        await db.exec(script("05_seed.sql"));
    });

    await Database.end();
}
