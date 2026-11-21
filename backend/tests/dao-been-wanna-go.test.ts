// Calls every BeenDAO and WannaGoDAO method, as the app does (backstage_dev on sisinf_dev), and checks the result.

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { givenHugoPost } from "./utils/sample-data.ts";
import { Database, type Transaction } from "../src/persistence/database.ts";
import { InvalidValueError } from "../src/persistence/errors.ts";
import { BeenDAO } from "../src/persistence/tables/been.ts";
import { PostDAO } from "../src/persistence/tables/posts.ts";
import { UserDAO } from "../src/persistence/tables/users.ts";
import { WannaGoDAO } from "../src/persistence/tables/wanna_go.ts";

useTestDatabase(import.meta.url);

const tx = <T>(work: (t: Transaction) => Promise<T>): Promise<T> => Database.transaction(work);

describe("been", () => {

    it("marks a date as been, with or without rating, and finds it", async () => {
        await givenHugoPost();
        await tx(t => BeenDAO.insert(t, { username: "oscar", concert: 1, rating: 4 }));
        await tx(t => BeenDAO.insert(t, { username: "marco", concert: 1, rating: null }));
        expect(await tx(t => BeenDAO.find(t, "oscar", 1))).toEqual({ username: "oscar", concert: 1, rating: 4 });
        expect(await tx(t => BeenDAO.find(t, "marco", 1))).toEqual({ username: "marco", concert: 1, rating: null });
        expect(await tx(t => BeenDAO.find(t, "hugo", 1))).toBeNull();
    });

    it("does not repeat a mark, saying so, and rejects a rating out of 1 to 5", async () => {
        await givenHugoPost();
        expect(await tx(t => BeenDAO.insert(t, { username: "oscar", concert: 1, rating: null }))).toBe(true);
        expect(await tx(t => BeenDAO.insert(t, { username: "oscar", concert: 1, rating: 3 }))).toBe(false);
        for (const rating of [0, 6]) {
            await expect(tx(t => BeenDAO.insert(t, { username: "marco", concert: 1, rating }))).rejects.toBeInstanceOf(InvalidValueError);
        }
    });

    it("lists the marks on a date by username, one page at a time, and counts them and averages their ratings, hiding banned users", async () => {
        await givenHugoPost();
        expect(await tx(t => BeenDAO.stats(t, 1))).toEqual({ total: 0, avgRating: null });
        await tx(t => BeenDAO.insert(t, { username: "oscar", concert: 1, rating: 4 }));
        await tx(t => BeenDAO.insert(t, { username: "marco", concert: 1, rating: null }));
        await tx(t => BeenDAO.insert(t, { username: "hugo", concert: 1, rating: 1 }));
        expect(await tx(t => BeenDAO.search(t, { concert: 1, limit: 2, after: null }))).toEqual([
            { username: "hugo", concert: 1, rating: 1 }, { username: "marco", concert: 1, rating: null },
        ]);
        expect(await tx(t => BeenDAO.search(t, { concert: 1, limit: 2, after: "marco" }))).toEqual([{ username: "oscar", concert: 1, rating: 4 }]);
        expect(await tx(t => BeenDAO.stats(t, 1))).toEqual({ total: 3, avgRating: 2.5 });
        await tx(t => UserDAO.setBanned(t, "hugo", true));
        expect((await tx(t => BeenDAO.search(t, { concert: 1, limit: 10, after: null }))).map(mark => mark.username)).toEqual(["marco", "oscar"]);
        expect(await tx(t => BeenDAO.stats(t, 1))).toEqual({ total: 2, avgRating: 4 });
    });

    it("removes a mark, saying whether there was one, and loses them with the post", async () => {
        const post = await givenHugoPost();
        await tx(t => BeenDAO.insert(t, { username: "oscar", concert: 1, rating: null }));
        await tx(t => BeenDAO.insert(t, { username: "marco", concert: 1, rating: null }));
        expect(await tx(t => BeenDAO.delete(t, "oscar", 1))).toBe(true);
        expect(await tx(t => BeenDAO.delete(t, "oscar", 1))).toBe(false);
        await tx(t => PostDAO.delete(t, post));
        expect(await tx(t => BeenDAO.find(t, "marco", 1))).toBeNull();
    });
});

describe("wannago", () => {

    it("marks a date as wannago, says whether it is marked, and does not repeat a mark", async () => {
        await givenHugoPost();
        expect(await tx(t => WannaGoDAO.insert(t, "oscar", 1))).toBe(true);
        expect(await tx(t => WannaGoDAO.exists(t, "oscar", 1))).toBe(true);
        expect(await tx(t => WannaGoDAO.exists(t, "marco", 1))).toBe(false);
        expect(await tx(t => WannaGoDAO.insert(t, "oscar", 1))).toBe(false);
    });

    it("lists the marks on a date by username, one page at a time, and counts them, hiding banned users", async () => {
        await givenHugoPost();
        await tx(t => WannaGoDAO.insert(t, "oscar", 1));
        await tx(t => WannaGoDAO.insert(t, "marco", 1));
        expect(await tx(t => WannaGoDAO.search(t, { concert: 1, limit: 1, after: null })))
            .toEqual([{ username: "marco", concert: 1, creationDate: expect.any(Date) }]);
        expect((await tx(t => WannaGoDAO.search(t, { concert: 1, limit: 1, after: "marco" }))).map(mark => mark.username)).toEqual(["oscar"]);
        expect(await tx(t => WannaGoDAO.count(t, 1))).toBe(2);
        await tx(t => UserDAO.setBanned(t, "marco", true));
        expect((await tx(t => WannaGoDAO.search(t, { concert: 1, limit: 10, after: null }))).map(mark => mark.username)).toEqual(["oscar"]);
        expect(await tx(t => WannaGoDAO.count(t, 1))).toBe(1);
    });

    it("removes a mark, saying whether there was one", async () => {
        await givenHugoPost();
        await tx(t => WannaGoDAO.insert(t, "oscar", 1));
        expect(await tx(t => WannaGoDAO.delete(t, "oscar", 1))).toBe(true);
        expect(await tx(t => WannaGoDAO.delete(t, "oscar", 1))).toBe(false);
    });
});
