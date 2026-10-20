// Area 1: everything compiles.
// The preamble already ran the table scripts (it fails if one of them does).
// These tests inspect what the scripts built, and check that the TypeScript code
// (src and tests) type-checks. There is no DAO for this, so they use plain SQL.

import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import "./utils/preamble.ts";
import { describe, expect, it } from "vitest";
import { sequence, setRLS } from "./utils/db.ts";
import { SCHEMA, TESTS_ROLE } from "./utils/constants.ts";

/** Every table of ddl.sql */
const TABLES = [
    "artists", "been", "comments", "concerts", "following", "likes", "moderation",
    "post_mentions", "posts", "reports", "settings", "users", "venues", "wanna_go",
];

/** Runs a query and returns its rows */
const query = (sql: string, params: unknown[] = []) => sequence(db => db.query(sql, params));

/** Runs a `SELECT count(*)::int AS n ...` query and returns n */
const count = async (sql: string, params: unknown[] = []): Promise<number> => (await query(sql, params))[0].n;

describe("init/roles.sql and init/schemas.sql", () => {

    it("give a tests role that cannot bypass RLS", async () => {
        expect(await query(
            `SELECT current_user AS name, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user`
        )).toEqual([{ name: TESTS_ROLE, rolsuper: false, rolbypassrls: false }]);
    });

    it("keep the tests role out of the other schemas", async () => {
        await expect(query(`SELECT * FROM sisinf_dev.users`))
            .rejects.toThrow(/permission denied for schema sisinf_dev/);
    });
});

describe("tables/ddl.sql", () => {

    it("creates every table, owned by the tests role", async () => {
        const rows = await query(`SELECT tablename, tableowner FROM pg_tables WHERE schemaname = $1 ORDER BY tablename`, [SCHEMA]);
        expect(rows).toEqual(TABLES.map(t => ({ tablename: t, tableowner: TESTS_ROLE })));
    });

    it("leaves the tables empty", async () => {
        // With RLS on, private rows (settings, reports) would not be counted
        await sequence(async db => {
            await setRLS(db, false);
            for (const table of TABLES) {
                expect((await db.query(`SELECT count(*)::int AS n FROM ${table}`))[0].n, table).toBe(0);
            }
        });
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

describe("tables/policies.sql", () => {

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
