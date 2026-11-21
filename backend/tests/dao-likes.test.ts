// Calls every LikeDAO method, as the app does (backstage_dev on sisinf_dev), and checks the result.
// The users that like a post are read with UserDAO.search (likes), also checked here.

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { givenHugoPost } from "./utils/sample-data.ts";
import { Database, type Transaction } from "../src/persistence/database.ts";
import { ReferenceNotFoundError } from "../src/persistence/errors.ts";
import { LikeDAO } from "../src/persistence/tables/likes.ts";
import { PostDAO } from "../src/persistence/tables/posts.ts";
import { UserDAO } from "../src/persistence/tables/users.ts";

useTestDatabase(import.meta.url);

const tx = <T>(work: (t: Transaction) => Promise<T>): Promise<T> => Database.transaction(work);

describe("reads", () => {

    it("says whether a user likes a post", async () => {
        const post = await givenHugoPost();
        await tx(t => LikeDAO.insert(t, "oscar", post));
        expect(await tx(t => LikeDAO.exists(t, "oscar", post))).toBe(true);
        expect(await tx(t => LikeDAO.exists(t, "marco", post))).toBe(false);
    });

    it("lists and counts the users that like a post, without banned users", async () => {
        const post = await givenHugoPost();
        await tx(async t => {
            for (const user of ["oscar", "marco", "hugo"]) await LikeDAO.insert(t, user, post);
            await UserDAO.setBanned(t, "marco", true);
        });
        await tx(async t => {
            const likers = await UserDAO.search(t, { query: null, likes: post, limit: 10, after: null });
            expect(likers.map(u => u.username)).toEqual(["hugo", "oscar"]);
            expect(await UserDAO.count(t, { query: null, likes: post })).toBe(2);
        });
    });
});

describe("writes", () => {

    it("does not repeat a like, saying so", async () => {
        const post = await givenHugoPost();
        expect(await tx(t => LikeDAO.insert(t, "oscar", post))).toBe(true);
        expect(await tx(t => LikeDAO.insert(t, "oscar", post))).toBe(false);
    });

    it("rejects liking a post that does not exist", async () => {
        await givenHugoPost();
        await expect(tx(t => LikeDAO.insert(t, "oscar", 9))).rejects.toBeInstanceOf(ReferenceNotFoundError);
    });

    it("unlikes a post, saying whether it was liked", async () => {
        const post = await givenHugoPost();
        await tx(t => LikeDAO.insert(t, "oscar", post));
        expect(await tx(t => LikeDAO.delete(t, "oscar", post))).toBe(true);
        expect(await tx(t => LikeDAO.delete(t, "oscar", post))).toBe(false);
    });

    it("loses the likes of a post when it is deleted", async () => {
        const post = await givenHugoPost();
        await tx(t => LikeDAO.insert(t, "oscar", post));
        await tx(t => PostDAO.delete(t, post));
        expect(await tx(t => LikeDAO.exists(t, "oscar", post))).toBe(false);
    });
});
