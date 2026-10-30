// Checks what the table scripts built.
// Plain SQL, since there is no DAO for this.

import "./utils/preamble.ts";
import { describe, expect, it } from "vitest";
import { sequence } from "./utils/db.ts";
import { SCHEMA, TESTS_ROLE } from "./utils/constants.ts";

/** Every table of ddl.sql */
const TABLES = [
    "artists", "been", "comments", "concerts", "following", "likes",
    "post_mentions", "posts", "reports", "users", "venues", "wanna_go",
];

/** Runs a query and returns its rows */
const query = (sql: string, params: unknown[] = []) => sequence(db => db.query(sql, params));

/** Runs a `SELECT count(*)::int AS n ...` query and returns n */
const count = async (sql: string, params: unknown[] = []): Promise<number> => (await query(sql, params))[0].n;

describe("init/roles.sql and init/schemas.sql", () => {

    it("give a tests role that is not a superuser", async () => {
        expect(await query(
            `SELECT current_user AS name, rolsuper FROM pg_roles WHERE rolname = current_user`
        )).toEqual([{ name: TESTS_ROLE, rolsuper: false }]);
    });

    it("keep the tests role out of the other schemas", async () => {
        await expect(query(`SELECT * FROM sisinf_dev.users`))
            .rejects.toThrow(/permission denied for schema sisinf_dev/);
    });
});

describe("ddl.sql", () => {

    it("creates every table, owned by the tests role", async () => {
        const rows = await query(`SELECT tablename, tableowner FROM pg_tables WHERE schemaname = $1 ORDER BY tablename`, [SCHEMA]);
        expect(rows).toEqual(TABLES.map(t => ({ tablename: t, tableowner: TESTS_ROLE })));
    });

    it("leaves the tables empty", async () => {
        await sequence(async db => {
            for (const table of TABLES) {
                expect((await db.query(`SELECT count(*)::int AS n FROM ${table}`))[0].n, table).toBe(0);
            }
        });
    });

    it("stores settings and moderation flags in users", async () => {
        const columns = await query(
            `SELECT table_name, column_name FROM information_schema.columns
             WHERE table_schema = $1 AND table_name = 'users'
             ORDER BY table_name, ordinal_position`, [SCHEMA]
        );
        expect(columns).toEqual([
            { table_name: "users", column_name: "username" },
            { table_name: "users", column_name: "name" },
            { table_name: "users", column_name: "profile_pic" },
            { table_name: "users", column_name: "auth_id" },
            { table_name: "users", column_name: "settings" },
            { table_name: "users", column_name: "artist_request_date" },
            { table_name: "users", column_name: "artist_request_status" },
            { table_name: "users", column_name: "is_admin" },
            { table_name: "users", column_name: "banned" },
        ]);
    });

    it("creates the indexes", async () => {
        expect(await count(
            `SELECT count(*)::int AS n FROM pg_indexes WHERE schemaname = $1 AND indexname LIKE 'idx_%'`, [SCHEMA]
        )).toBe(17);
    });
});
