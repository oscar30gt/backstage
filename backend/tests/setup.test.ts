// Area 1: everything compiles.
// The preamble already ran every setup script (it fails if one of them does).
// These tests check that the scripts built what they should, and that the
// TypeScript code (src and tests) type-checks.

import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { asPostgres } from "./utils/db.ts";
import { SCHEMA } from "./utils/constants.ts";

/** Every table of 03_ddl.sql, with its expected number of seed rows (05_seed.sql) */
const SEED_ROWS: Record<string, number> = {
    users: 3,
    settings: 3,
    moderation: 1,
    artists: 2,
    following: 2,
    venues: 2,
    posts: 2,
    concerts: 3,
    post_mentions: 1,
    likes: 2,
    comments: 2,
    reports: 0,
    been: 1,
    wanna_go: 2,
};
const TABLES = Object.keys(SEED_ROWS).sort();

/** Runs a query as postgres (bypassing RLS) and returns its rows */
const query = (sql: string, params: unknown[] = []) => asPostgres(db => db.query(sql, params));

/** Runs a `SELECT count(*)::int AS n ...` query as postgres and returns n */
const count = async (sql: string, params: unknown[] = []): Promise<number> => (await query(sql, params))[0].n;

describe("03_ddl.sql", () => {

    it("creates every table", async () => {
        const rows = await query(`SELECT tablename FROM pg_tables WHERE schemaname = $1 ORDER BY tablename`, [SCHEMA]);
        expect(rows.map(r => r.tablename)).toEqual(TABLES);
    });

    it("keeps is_admin and banned out of users, in moderation", async () => {
        const columns = await query(
            `SELECT table_name, column_name FROM information_schema.columns
             WHERE table_schema = $1 AND table_name IN ('users', 'moderation')
             ORDER BY table_name, ordinal_position`, [SCHEMA]
        );
        expect(columns).toEqual([
            { table_name: "moderation", column_name: "username" },
            { table_name: "moderation", column_name: "is_admin" },
            { table_name: "moderation", column_name: "banned" },
            { table_name: "users", column_name: "username" },
            { table_name: "users", column_name: "name" },
            { table_name: "users", column_name: "profile_pic" },
            { table_name: "users", column_name: "auth_id" },
        ]);
    });

    it("creates the indexes", async () => {
        expect(await count(
            `SELECT count(*)::int AS n FROM pg_indexes WHERE schemaname = $1 AND indexname LIKE 'idx_%'`, [SCHEMA]
        )).toBe(18);
    });
});

describe("04_policies.sql", () => {

    it("enables and forces RLS on every table", async () => {
        const rows = await query(
            `SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity
             FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = $1 AND c.relkind = 'r' ORDER BY c.relname`, [SCHEMA]
        );
        expect(rows).toEqual(TABLES.map(t => ({ relname: t, relrowsecurity: true, relforcerowsecurity: true })));
    });

    it("gives every table a SELECT policy", async () => {
        const rows = await query(
            `SELECT DISTINCT tablename FROM pg_policies
             WHERE schemaname = $1 AND cmd IN ('SELECT', 'ALL') ORDER BY tablename`, [SCHEMA]
        );
        expect(rows.map(r => r.tablename)).toEqual(TABLES);
    });

    it("creates the helper functions", async () => {
        const rows = await query(
            `SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
             WHERE n.nspname = $1 ORDER BY p.proname`, [SCHEMA]
        );
        expect(rows.map(r => r.proname)).toEqual(["app_is_admin", "app_owns_post", "app_uid", "app_user"]);
    });
});

describe("05_seed.sql", () => {

    it.each(TABLES)("loads the seed rows of %s", async table => {
        expect(await count(`SELECT count(*)::int AS n FROM ${table}`)).toBe(SEED_ROWS[table]);
    });
});

describe("TypeScript", () => {

    it("type-checks src and tests", () => {
        const root = fileURLToPath(new URL("..", import.meta.url));
        const tsc = fileURLToPath(new URL("../node_modules/typescript/bin/tsc", import.meta.url));
        try {
            execFileSync(process.execPath, [tsc, "--noEmit", "-p", root], { encoding: "utf8" });
        } catch (e) {
            // tsc prints its errors to stdout
            throw new Error((e as { stdout?: string }).stdout || String(e));
        }
    }, 60_000);
});
