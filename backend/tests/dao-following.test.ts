// Calls every FollowingDAO method, as the app does (backstage_dev on sisinf_dev), and checks the result.
// The lists of follows are read with ArtistDAO.search and UserDAO.search (see dao-artists and dao-users).

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { HUGO, givenArtists, givenFollows, givenUsers, hugo, hugoArtist, oscar } from "./utils/sample-data.ts";
import { Database } from "../src/lib/database.ts";
import { DuplicateError } from "../src/lib/daoError.ts";
import { FollowingDAO } from "../src/tables/following.ts";
import { UserDAO } from "../src/tables/users.ts";

useTestDatabase(import.meta.url);

/** PostgreSQL error codes (SQLSTATE) of the constraint violations */
const FOREIGN_KEY_VIOLATION = "23503";
const CHECK_VIOLATION = "23514";

const tx = <T>(work: (db: Database) => Promise<T>): Promise<T> => Database.transaction(work);

/** The followers of hugo */
const hugoFollowers = (): Promise<number> => tx(db => UserDAO.count(db, { query: null, follows: "hugo" }));

describe("reads", () => {

    it("says whether a user follows an artist", async () => {
        await givenUsers(oscar, hugo);
        await givenArtists(hugoArtist);
        await givenFollows(["oscar", "hugo"]);
        expect(await tx(db => FollowingDAO.exists(db, "oscar", "hugo"))).toBe(true);
        expect(await tx(db => FollowingDAO.exists(db, "hugo", "oscar"))).toBe(false);
    });
});

describe("writes", () => {

    it("follows an artist", async () => {
        await givenUsers(oscar, hugo);
        await givenArtists(hugoArtist);
        await tx(db => FollowingDAO.insert(db, "oscar", "hugo"));
        expect(await hugoFollowers()).toBe(1);
    });

    it("rejects a repeated follow, saying which one", async () => {
        await givenUsers(oscar, hugo);
        await givenArtists(hugoArtist);
        await givenFollows(["oscar", "hugo"]);
        await expect(tx(db => FollowingDAO.insert(db, "oscar", "hugo"))).rejects.toThrow(DuplicateError);
        await expect(tx(db => FollowingDAO.insert(db, "oscar", "hugo"))).rejects.toThrow(`"oscar" already follows "hugo"`);
    });

    it("rejects following a user that is not an artist, or oneself", async () => {
        await givenUsers(oscar, hugo);
        await givenArtists(hugoArtist);
        await expect(tx(db => FollowingDAO.insert(db, "hugo", "oscar"))).rejects.toMatchObject({ code: FOREIGN_KEY_VIOLATION });
        await expect(tx(db => FollowingDAO.insert(db, "hugo", "hugo"))).rejects.toMatchObject({ code: CHECK_VIOLATION });
    });

    it("unfollows an artist, saying whether it was followed", async () => {
        await givenUsers(oscar, hugo);
        await givenArtists(hugoArtist);
        await givenFollows(["oscar", "hugo"]);
        expect(await tx(db => FollowingDAO.delete(db, "oscar", "hugo"))).toBe(true);
        expect(await tx(db => FollowingDAO.delete(db, "oscar", "hugo"))).toBe(false);
        expect(await hugoFollowers()).toBe(0);
    });

    it("loses the follows of the artist when its user is deleted", async () => {
        await givenUsers(oscar, hugo);
        await givenArtists(hugoArtist);
        await givenFollows(["oscar", "hugo"]);
        await tx(db => UserDAO.deleteByAuthId(db, HUGO));
        expect(await tx(db => FollowingDAO.delete(db, "oscar", "hugo"))).toBe(false);
    });
});
