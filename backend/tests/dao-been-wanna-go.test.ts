// Calls every BeenDAO and WannaGoDAO method, as the app does (backstage_dev on sisinf_dev), and checks the result.

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { givenHugoPost } from "./utils/sample-data.ts";
import { Database } from "../src/lib/database.ts";
import { DuplicateError } from "../src/lib/daoError.ts";
import { BeenDAO } from "../src/tables/been.ts";
import { PostDAO } from "../src/tables/posts.ts";
import { UserDAO } from "../src/tables/users.ts";
import { WannaGoDAO } from "../src/tables/wanna_go.ts";

useTestDatabase(import.meta.url);

/** PostgreSQL error code (SQLSTATE) of a check violation */
const CHECK_VIOLATION = "23514";

const tx = <T>(work: (db: Database) => Promise<T>): Promise<T> => Database.transaction(work);

describe("been", () => {

    it("marks a date as been, with or without rating, and finds it", async () => {
        await givenHugoPost();
        await tx(db => BeenDAO.insert(db, { username: "oscar", concert: 1, rating: 4 }));
        await tx(db => BeenDAO.insert(db, { username: "marco", concert: 1, rating: null }));
        expect(await tx(db => BeenDAO.find(db, "oscar", 1))).toEqual({ username: "oscar", concert: 1, rating: 4 });
        expect(await tx(db => BeenDAO.find(db, "marco", 1))).toEqual({ username: "marco", concert: 1, rating: null });
        expect(await tx(db => BeenDAO.find(db, "hugo", 1))).toBeNull();
    });

    it("rejects a repeated mark, and a rating out of 1 to 5", async () => {
        await givenHugoPost();
        await tx(db => BeenDAO.insert(db, { username: "oscar", concert: 1, rating: null }));
        await expect(tx(db => BeenDAO.insert(db, { username: "oscar", concert: 1, rating: 3 }))).rejects.toThrow(DuplicateError);
        for (const rating of [0, 6]) {
            await expect(tx(db => BeenDAO.insert(db, { username: "marco", concert: 1, rating }))).rejects.toMatchObject({ code: CHECK_VIOLATION });
        }
    });

    it("lists the marks on a date by username, one page at a time, and counts them and averages their ratings, hiding banned users", async () => {
        await givenHugoPost();
        expect(await tx(db => BeenDAO.stats(db, 1))).toEqual({ total: 0, avgRating: null });
        await tx(db => BeenDAO.insert(db, { username: "oscar", concert: 1, rating: 4 }));
        await tx(db => BeenDAO.insert(db, { username: "marco", concert: 1, rating: null }));
        await tx(db => BeenDAO.insert(db, { username: "hugo", concert: 1, rating: 1 }));
        expect(await tx(db => BeenDAO.search(db, { concert: 1, limit: 2, after: null }))).toEqual([
            { username: "hugo", concert: 1, rating: 1 }, { username: "marco", concert: 1, rating: null },
        ]);
        expect(await tx(db => BeenDAO.search(db, { concert: 1, limit: 2, after: "marco" }))).toEqual([{ username: "oscar", concert: 1, rating: 4 }]);
        expect(await tx(db => BeenDAO.stats(db, 1))).toEqual({ total: 3, avgRating: 2.5 });
        await tx(db => UserDAO.setBanned(db, "hugo", true));
        expect((await tx(db => BeenDAO.search(db, { concert: 1, limit: 10, after: null }))).map(mark => mark.username)).toEqual(["marco", "oscar"]);
        expect(await tx(db => BeenDAO.stats(db, 1))).toEqual({ total: 2, avgRating: 4 });
    });

    it("removes a mark, saying whether there was one, and loses them with the post", async () => {
        const post = await givenHugoPost();
        await tx(db => BeenDAO.insert(db, { username: "oscar", concert: 1, rating: null }));
        await tx(db => BeenDAO.insert(db, { username: "marco", concert: 1, rating: null }));
        expect(await tx(db => BeenDAO.delete(db, "oscar", 1))).toBe(true);
        expect(await tx(db => BeenDAO.delete(db, "oscar", 1))).toBe(false);
        await tx(db => PostDAO.delete(db, post));
        expect(await tx(db => BeenDAO.find(db, "marco", 1))).toBeNull();
    });
});

describe("wannago", () => {

    it("marks a date as wannago, says whether it is marked, and rejects a repeated mark", async () => {
        await givenHugoPost();
        await tx(db => WannaGoDAO.insert(db, "oscar", 1));
        expect(await tx(db => WannaGoDAO.exists(db, "oscar", 1))).toBe(true);
        expect(await tx(db => WannaGoDAO.exists(db, "marco", 1))).toBe(false);
        await expect(tx(db => WannaGoDAO.insert(db, "oscar", 1))).rejects.toThrow(DuplicateError);
    });

    it("lists the marks on a date by username, one page at a time, and counts them, hiding banned users", async () => {
        await givenHugoPost();
        await tx(db => WannaGoDAO.insert(db, "oscar", 1));
        await tx(db => WannaGoDAO.insert(db, "marco", 1));
        expect(await tx(db => WannaGoDAO.search(db, { concert: 1, limit: 1, after: null })))
            .toEqual([{ username: "marco", concert: 1, creationDate: expect.any(Date) }]);
        expect((await tx(db => WannaGoDAO.search(db, { concert: 1, limit: 1, after: "marco" }))).map(mark => mark.username)).toEqual(["oscar"]);
        expect(await tx(db => WannaGoDAO.count(db, 1))).toBe(2);
        await tx(db => UserDAO.setBanned(db, "marco", true));
        expect((await tx(db => WannaGoDAO.search(db, { concert: 1, limit: 10, after: null }))).map(mark => mark.username)).toEqual(["oscar"]);
        expect(await tx(db => WannaGoDAO.count(db, 1))).toBe(1);
    });

    it("removes a mark, saying whether there was one", async () => {
        await givenHugoPost();
        await tx(db => WannaGoDAO.insert(db, "oscar", 1));
        expect(await tx(db => WannaGoDAO.delete(db, "oscar", 1))).toBe(true);
        expect(await tx(db => WannaGoDAO.delete(db, "oscar", 1))).toBe(false);
    });
});
