// The genres of the app are written in three places, which must be the same list in the same order:
// backend/src/lib/genres.ts, genre_values() in database/src/ddl.sql and frontend/lib/genres.ts (display names).

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { GENRES } from "../src/lib/genres.ts";
import { GENRES as FRONTEND_GENRES } from "../../frontend/lib/genres.ts";

const db = useTestDatabase(import.meta.url);

describe("GENRES", () => {

    it("are the genre_values() of the database", async () => {
        const { rows } = await db.admin.query<{ genres: string[] }>(`SELECT genre_values() AS genres`);
        expect(rows[0].genres).toEqual([...GENRES]);
    });

    it("are the genres of the frontend, lowercased", () => {
        expect(FRONTEND_GENRES.map(name => name.toLowerCase())).toEqual([...GENRES]);
    });

    it("have no repeats", () => {
        expect(new Set(GENRES).size).toBe(GENRES.length);
    });
});
