// Runs seed.sql on sisinf_dev and checks its verification table: the rows of every table against the expected ones.
// The only test file that uses seed.sql.

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { TABLES } from "./utils/sample-data.ts";
import { Database } from "../src/persistence/database.ts";
import { ArtistDAO } from "../src/persistence/tables/artists.ts";
import { UserDAO } from "../src/persistence/tables/users.ts";

const db = useTestDatabase(import.meta.url, { seed: true });

/** The verification table, with its counts as numbers */
const counts = () => db.seedOutput.map(r => ({ table: String(r.table_name), rows: Number(r.rows), expected: Number(r.expected) }));

describe("seed.sql", () => {

    it("checks every table", () => {
        expect(counts().map(c => c.table).sort()).toEqual(TABLES);
    });

    it("fills every table with the expected number of rows", () => {
        for (const { table, rows, expected } of counts()) expect(rows, table).toBe(expected);
    });

    it("gives every user a genre map that sums 100, after its interactions", async () => {
        const { rows } = await db.admin.query(
            `SELECT username, count(*)::int AS genres, sum(weight)::float8 AS total FROM genre_affinity GROUP BY username ORDER BY username`
        );
        expect(rows.map(r => [r.username, r.genres])).toEqual([["hugo", 22], ["marco", 22], ["oscar", 22]]);
        for (const { username, total } of rows) expect(total, username).toBeCloseTo(100, 3);
    });

    it("leaves data the app can read", async () => {
        await Database.transaction(async tx => {
            expect((await UserDAO.findByUsername(tx, "oscar"))?.isAdmin).toBe(true);
            const artists = await ArtistDAO.search(tx, { query: null, limit: 100, after: null });
            expect(artists.map(a => a.username)).toEqual(["hugo", "marco"]);
        });
    });
});
