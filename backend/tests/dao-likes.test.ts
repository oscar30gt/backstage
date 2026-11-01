// Calls every LikeDAO method, as the app does (backstage_dev on sisinf_dev), and checks the result.
// The users that like a post are read with UserDAO.search (likes), also checked here.

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { givenHugoPost } from "./utils/sample-data.ts";
import { Database } from "../src/lib/database.ts";
import { DuplicateError } from "../src/lib/daoError.ts";
import { LikeDAO } from "../src/tables/likes.ts";
import { PostDAO } from "../src/tables/posts.ts";
import { UserDAO } from "../src/tables/users.ts";

useTestDatabase(import.meta.url);

/** PostgreSQL error code (SQLSTATE) of a foreign key violation */
const FOREIGN_KEY_VIOLATION = "23503";

const tx = <T>(work: (db: Database) => Promise<T>): Promise<T> => Database.transaction(work);

describe("reads", () => {

    it("says whether a user likes a post", async () => {
        const post = await givenHugoPost();
        await tx(db => LikeDAO.insert(db, "oscar", post));
        expect(await tx(db => LikeDAO.exists(db, "oscar", post))).toBe(true);
        expect(await tx(db => LikeDAO.exists(db, "marco", post))).toBe(false);
    });

    it("lists and counts the users that like a post, without banned users", async () => {
        const post = await givenHugoPost();
        await tx(async db => {
            for (const user of ["oscar", "marco", "hugo"]) await LikeDAO.insert(db, user, post);
            await UserDAO.setBanned(db, "marco", true);
        });
        await tx(async db => {
            const likers = await UserDAO.search(db, { query: null, likes: post, limit: 10, after: null });
            expect(likers.map(u => u.username)).toEqual(["hugo", "oscar"]);
            expect(await UserDAO.count(db, { query: null, likes: post })).toBe(2);
        });
    });
});

describe("writes", () => {

    it("rejects a repeated like, saying which one", async () => {
        const post = await givenHugoPost();
        await tx(db => LikeDAO.insert(db, "oscar", post));
        await expect(tx(db => LikeDAO.insert(db, "oscar", post))).rejects.toThrow(DuplicateError);
        await expect(tx(db => LikeDAO.insert(db, "oscar", post))).rejects.toThrow(`"oscar" already likes post ${post}`);
    });

    it("rejects liking a post that does not exist", async () => {
        await givenHugoPost();
        await expect(tx(db => LikeDAO.insert(db, "oscar", 9))).rejects.toMatchObject({ code: FOREIGN_KEY_VIOLATION });
    });

    it("unlikes a post, saying whether it was liked", async () => {
        const post = await givenHugoPost();
        await tx(db => LikeDAO.insert(db, "oscar", post));
        expect(await tx(db => LikeDAO.delete(db, "oscar", post))).toBe(true);
        expect(await tx(db => LikeDAO.delete(db, "oscar", post))).toBe(false);
    });

    it("loses the likes of a post when it is deleted", async () => {
        const post = await givenHugoPost();
        await tx(db => LikeDAO.insert(db, "oscar", post));
        await tx(db => PostDAO.delete(db, post));
        expect(await tx(db => LikeDAO.exists(db, "oscar", post))).toBe(false);
    });
});
