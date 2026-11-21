// Calls every FollowingDAO method, as the app does (backstage_dev on sisinf_dev), and checks the result.
// The lists of follows are read with UserDAO.search (see dao-users).

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { givenArtists, givenFollows, givenUsers, hugo, hugoArtist, oscar } from "./utils/sample-data.ts";
import { Database, type Transaction } from "../src/persistence/database.ts";
import { InvalidValueError, ReferenceNotFoundError } from "../src/persistence/errors.ts";
import { FollowingDAO } from "../src/persistence/tables/following.ts";
import { UserDAO } from "../src/persistence/tables/users.ts";

useTestDatabase(import.meta.url);

const tx = <T>(work: (t: Transaction) => Promise<T>): Promise<T> => Database.transaction(work);

/** The followers of hugo */
const hugoFollowers = (): Promise<number> => tx(t => UserDAO.count(t, { query: null, follows: "hugo" }));

describe("reads", () => {

    it("says whether a user follows an artist", async () => {
        await givenUsers(oscar, hugo);
        await givenArtists(hugoArtist);
        await givenFollows(["oscar", "hugo"]);
        expect(await tx(t => FollowingDAO.exists(t, "oscar", "hugo"))).toBe(true);
        expect(await tx(t => FollowingDAO.exists(t, "hugo", "oscar"))).toBe(false);
    });
});

describe("writes", () => {

    it("follows an artist", async () => {
        await givenUsers(oscar, hugo);
        await givenArtists(hugoArtist);
        await tx(t => FollowingDAO.insert(t, "oscar", "hugo"));
        expect(await hugoFollowers()).toBe(1);
    });

    it("does not repeat a follow, saying so", async () => {
        await givenUsers(oscar, hugo);
        await givenArtists(hugoArtist);
        await givenFollows(["oscar", "hugo"]);
        expect(await tx(t => FollowingDAO.insert(t, "oscar", "hugo"))).toBe(false);
    });

    it("rejects following a user that is not an artist, or oneself", async () => {
        await givenUsers(oscar, hugo);
        await givenArtists(hugoArtist);
        await expect(tx(t => FollowingDAO.insert(t, "hugo", "oscar"))).rejects.toBeInstanceOf(ReferenceNotFoundError);
        await expect(tx(t => FollowingDAO.insert(t, "hugo", "hugo"))).rejects.toBeInstanceOf(InvalidValueError);
    });

    it("unfollows an artist, saying whether it was followed", async () => {
        await givenUsers(oscar, hugo);
        await givenArtists(hugoArtist);
        await givenFollows(["oscar", "hugo"]);
        expect(await tx(t => FollowingDAO.delete(t, "oscar", "hugo"))).toBe(true);
        expect(await tx(t => FollowingDAO.delete(t, "oscar", "hugo"))).toBe(false);
        expect(await hugoFollowers()).toBe(0);
    });

    it("loses the follows of the artist when its user is deleted", async () => {
        await givenUsers(oscar, hugo);
        await givenArtists(hugoArtist);
        await givenFollows(["oscar", "hugo"]);
        await tx(t => UserDAO.delete(t, "hugo"));
        expect(await tx(t => FollowingDAO.delete(t, "oscar", "hugo"))).toBe(false);
    });
});
