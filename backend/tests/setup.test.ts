// Checks what database/src/init, ddl.sql and genre_affinity.sql build, and what each role can do.
// Plain SQL as postgres: there is no DAO for this.

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { ROLES, sqlScript } from "./utils/admin.ts";
import { TABLES } from "./utils/sample-data.ts";

// Both schemas get their tables, to check the privileges of each role on its own
const db = useTestDatabase(import.meta.url, { schemas: ["sisinf_app", "sisinf_dev"], reset: false });

/** Runs a query as postgres and returns its rows */
const query = async (sql: string, params: unknown[] = []) => (await db.admin.query(sql, params)).rows;

/**
 * Runs `work` as `role`, working on `schema`, in a transaction that is always rolled back.
 * Each call is its own transaction, so a query that fails does not affect the next ones.
 */
async function asRole<T>(role: string, schema: string, work: () => Promise<T>): Promise<T> {
    await db.admin.query("BEGIN");
    try {
        await db.admin.query(`SET LOCAL ROLE ${role}`);
        await db.admin.query(`SET LOCAL search_path TO ${schema}, extensions`);
        return await work();
    } finally {
        await db.admin.query("ROLLBACK");
    }
}

/** Runs a script as postgres on `schema`, and restores the search path afterwards */
async function runOn(schema: string, script: string): Promise<void> {
    await db.admin.query(`SET search_path TO ${schema}`);
    try {
        await db.admin.query(sqlScript(script));
    } finally {
        await db.admin.query(`SET search_path TO sisinf_dev, extensions`);
    }
}

describe("init/roles.sql", () => {

    it("creates the two roles, which can log in but cannot manage the server", async () => {
        expect(await query(
            `SELECT rolname, rolcanlogin, rolsuper, rolcreatedb, rolcreaterole
             FROM pg_roles WHERE rolname LIKE 'backstage%' ORDER BY rolname`
        )).toEqual(ROLES.map(rolname => ({ rolname, rolcanlogin: true, rolsuper: false, rolcreatedb: false, rolcreaterole: false })));
    });

    it("makes each role work on its own schema by default", async () => {
        const settings = await query(
            `SELECT r.rolname, s.setconfig FROM pg_db_role_setting s JOIN pg_roles r ON r.oid = s.setrole
             WHERE r.rolname LIKE 'backstage%' ORDER BY r.rolname`
        );
        expect(settings).toEqual([
            { rolname: "backstage_app", setconfig: ["search_path=sisinf_app, extensions, public"] },
            { rolname: "backstage_dev", setconfig: ["search_path=sisinf_dev, extensions, public"] },
        ]);
    });

    it("lets postgres act as both roles", async () => {
        for (const role of ROLES) {
            expect(await asRole(role, "public", () => query(`SELECT current_user AS role`))).toEqual([{ role }]);
        }
    });
});

describe("init/schemas.sql", () => {

    it("creates the schemas, owned by postgres", async () => {
        expect(await query(
            `SELECT nspname, pg_get_userbyid(nspowner) AS owner FROM pg_namespace
             WHERE nspname LIKE 'sisinf%' OR nspname = 'extensions' ORDER BY nspname`
        )).toEqual([
            { nspname: "extensions", owner: "postgres" },
            { nspname: "sisinf_app", owner: "postgres" },
            { nspname: "sisinf_dev", owner: "postgres" },
        ]);
    });

    it("installs PostGIS in the extensions schema", async () => {
        expect(await query(
            `SELECT e.extname, n.nspname FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace WHERE e.extname = 'postgis'`
        )).toEqual([{ extname: "postgis", nspname: "extensions" }]);
    });
});

describe("ddl.sql", () => {

    it.each(["sisinf_app", "sisinf_dev"])("creates every table in %s, owned by postgres", async schema => {
        expect(await query(`SELECT tablename, tableowner FROM pg_tables WHERE schemaname = $1 ORDER BY tablename`, [schema]))
            .toEqual(TABLES.map(tablename => ({ tablename, tableowner: "postgres" })));
    });

    it.each(["sisinf_app", "sisinf_dev"])("creates the indexes in %s", async schema => {
        expect(await query(`SELECT count(*)::int AS n FROM pg_indexes WHERE schemaname = $1 AND indexname LIKE 'idx_%'`, [schema]))
            .toEqual([{ n: 16 }]);
    });

    it.each(["sisinf_app", "sisinf_dev"])("limits every URL column with the url domain in %s", async schema => {
        expect(await query(
            `SELECT table_name, column_name FROM information_schema.columns
             WHERE table_schema = $1 AND domain_name = 'url' ORDER BY table_name`, [schema]
        )).toEqual([
            { table_name: "concerts", column_name: "tickets_url" },
            { table_name: "posts", column_name: "banner_url" },
            { table_name: "users", column_name: "avatar_url" },
        ]);
    });

    it.each(["sisinf_app", "sisinf_dev"])("limits every genre column with the genre domain in %s", async schema => {
        // A genre[] column is an array (_genre) whose elements are of the domain
        expect(await query(
            `SELECT c.relname AS table_name, a.attname AS column_name, t.typname AS type
             FROM pg_attribute a
             JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace
             JOIN pg_type t ON t.oid = a.atttypid LEFT JOIN pg_type e ON e.oid = t.typelem
             WHERE n.nspname = $1 AND c.relkind = 'r' AND t.typnamespace = n.oid AND 'genre' IN (t.typname, e.typname)
             ORDER BY c.relname`, [schema]
        )).toEqual([
            { table_name: "artists", column_name: "genres", type: "_genre" },
            { table_name: "genre_affinity", column_name: "genre", type: "genre" },
            { table_name: "posts", column_name: "genre", type: "genre" },
        ]);
    });

    it.each(["sisinf_app", "sisinf_dev"])("creates the triggers of the recommendations in %s", async schema => {
        expect(await query(
            `SELECT t.tgname, c.relname FROM pg_trigger t
             JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = $1 AND NOT t.tgisinternal ORDER BY t.tgname`, [schema]
        )).toEqual([
            { tgname: "been_genre_affinity", relname: "been" },
            { tgname: "likes_genre_affinity", relname: "likes" },
            { tgname: "wanna_go_genre_affinity", relname: "wanna_go" },
        ]);
    });

    it("refuses to run outside the backstage schemas", async () => {
        await expect(runOn("public", "ddl.sql")).rejects.toThrow(/only works for sisinf schemas/);
    });
});

describe("genre_affinity.sql", () => {

    it("refuses to run outside the backstage schemas", async () => {
        await expect(runOn("public", "genre_affinity.sql")).rejects.toThrow(/only works for sisinf schemas/);
    });
});

describe("seed.sql and drop.sql", () => {

    it("refuse to run on production", async () => {
        await expect(runOn("sisinf_app", "seed.sql")).rejects.toThrow(/only runs on sisinf_dev/);
        await expect(runOn("sisinf_app", "drop.sql")).rejects.toThrow(/only runs on sisinf_dev/);
        expect(await query(`SELECT count(*)::int AS n FROM pg_tables WHERE schemaname = 'sisinf_app'`)).toEqual([{ n: TABLES.length }]);
    });
});

describe.each([
    { role: "backstage_app", own: "sisinf_app", other: "sisinf_dev" },
    { role: "backstage_dev", own: "sisinf_dev", other: "sisinf_app" },
])("$role", ({ role, own, other }) => {

    it(`reads and writes rows in ${own}, generated ids included`, async () => {
        await asRole(role, own, async () => {
            await query(`INSERT INTO users (username, name, auth_id) VALUES ('hugo', 'Hugo', gen_random_uuid())`);
            await query(`INSERT INTO artists (username) VALUES ('hugo')`);
            const [{ id }] = await query(`INSERT INTO posts (title, owner) VALUES ('Live', 'hugo') RETURNING id`);
            expect(typeof id).toBe("number");

            await query(`UPDATE users SET name = 'Hugo G.' WHERE username = 'hugo'`);
            expect(await query(`SELECT name FROM users`)).toEqual([{ name: "Hugo G." }]);
            await query(`DELETE FROM users WHERE username = 'hugo'`);
            expect(await query(`SELECT count(*)::int AS n FROM posts`)).toEqual([{ n: 0 }]);
        });
    });

    it(`cannot create, alter, drop or empty the tables of ${own}`, async () => {
        await expect(asRole(role, own, () => query(`CREATE TABLE extra (id int)`))).rejects.toThrow(`permission denied for schema ${own}`);
        await expect(asRole(role, own, () => query(`ALTER TABLE users ADD COLUMN extra int`))).rejects.toThrow("must be owner of table users");
        await expect(asRole(role, own, () => query(`DROP TABLE users`))).rejects.toThrow("must be owner of table users");
        await expect(asRole(role, own, () => query(`TRUNCATE users`))).rejects.toThrow("permission denied for table users");
    });

    it(`cannot use ${other}`, async () => {
        await expect(asRole(role, own, () => query(`SELECT * FROM ${other}.users`))).rejects.toThrow(`permission denied for schema ${other}`);
    });

    it("can use PostGIS", async () => {
        const [{ meters }] = await asRole(role, own, () => query(
            `SELECT ST_Distance('SRID=4326;POINT(-0.8891 41.6488)'::geography, 'SRID=4326;POINT(-0.4089 42.1401)'::geography) AS meters`
        ));
        expect(meters).toBeGreaterThan(50_000);
    });
});
