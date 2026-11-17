// Calls every BlockedDAO method, as the app does (backstage_dev on sisinf_dev), and checks the result.
// The lists of blocked users are read with UserDAO.search (blockedBy), and the rest of the DAOs hide
// the content of the blocks (see api-blocks).

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { HUGO, givenArtists, givenBlocks, givenFollows, givenUsers, hugo, hugoArtist, marco, marcoArtist, oscar } from "./utils/sample-data.ts";
import { Database } from "../src/lib/database.ts";
import { DuplicateError } from "../src/lib/daoError.ts";
import { BlockedDAO } from "../src/tables/blocked.ts";
import { FollowingDAO } from "../src/tables/following.ts";
import { UserDAO } from "../src/tables/users.ts";

useTestDatabase(import.meta.url);

/** PostgreSQL error codes (SQLSTATE) of the constraint violations */
const FOREIGN_KEY_VIOLATION = "23503";
const CHECK_VIOLATION = "23514";

const tx = <T>(work: (db: Database) => Promise<T>): Promise<T> => Database.transaction(work);

describe("reads", () => {

    it("says whether a user blocks another one", async () => {
        await givenUsers(oscar, hugo);
        await givenBlocks(["oscar", "hugo"]);
        expect(await tx(db => BlockedDAO.exists(db, "oscar", "hugo"))).toBe(true);
        expect(await tx(db => BlockedDAO.exists(db, "hugo", "oscar"))).toBe(false);
    });

    it("lists the users a user blocks, with when, through UserDAO.search", async () => {
        await givenUsers(oscar, hugo, marco);
        await givenBlocks(["oscar", "marco"], ["oscar", "hugo"], ["hugo", "oscar"]);
        const blocked = await tx(db => UserDAO.search(db, { query: null, limit: 10, after: null, blockedBy: "oscar" }));
        expect(blocked.map(u => u.username)).toEqual(["hugo", "marco"]);
        expect(blocked.every(u => u.relationDate instanceof Date)).toBe(true);
        expect(await tx(db => UserDAO.count(db, { query: null, blockedBy: "oscar" }))).toBe(2);
    });

    it("tells which users block the viewer", async () => {
        await givenUsers(oscar, hugo, marco);
        await givenBlocks(["hugo", "oscar"]);
        expect((await tx(db => UserDAO.findByUsername(db, "hugo", false, "oscar")))?.blocksViewer).toBe(true);
        expect((await tx(db => UserDAO.findByUsername(db, "oscar", false, "hugo")))?.blocksViewer).toBe(false);
        expect((await tx(db => UserDAO.findByUsername(db, "hugo")))?.blocksViewer).toBe(false);
        const found = await tx(db => UserDAO.findAllByUsername(db, ["hugo", "marco"], "oscar"));
        expect(found.map(u => [u.username, u.blocksViewer]).sort()).toEqual([["hugo", true], ["marco", false]]);
        const listed = await tx(db => UserDAO.search(db, { query: null, limit: 10, after: null, viewer: "oscar" }));
        expect(listed.map(u => [u.username, u.blocksViewer])).toEqual([["hugo", true], ["marco", false], ["oscar", false]]);
    });
});

describe("writes", () => {

    it("blocks a user", async () => {
        await givenUsers(oscar, hugo);
        await tx(db => BlockedDAO.insert(db, "oscar", "hugo"));
        expect(await tx(db => BlockedDAO.exists(db, "oscar", "hugo"))).toBe(true);
    });

    it("removes the follows between both users, in either direction", async () => {
        await givenUsers(oscar, hugo, marco);
        await givenArtists(hugoArtist, marcoArtist);
        await givenFollows(["hugo", "marco"], ["marco", "hugo"], ["oscar", "hugo"]);
        await tx(db => BlockedDAO.insert(db, "hugo", "marco"));
        expect(await tx(db => FollowingDAO.exists(db, "hugo", "marco"))).toBe(false);
        expect(await tx(db => FollowingDAO.exists(db, "marco", "hugo"))).toBe(false);
        expect(await tx(db => FollowingDAO.exists(db, "oscar", "hugo"))).toBe(true);
    });

    it("rejects a repeated block, saying which one", async () => {
        await givenUsers(oscar, hugo);
        await givenBlocks(["oscar", "hugo"]);
        await expect(tx(db => BlockedDAO.insert(db, "oscar", "hugo"))).rejects.toThrow(DuplicateError);
        await expect(tx(db => BlockedDAO.insert(db, "oscar", "hugo"))).rejects.toThrow(`"oscar" already blocks "hugo"`);
    });

    it("rejects blocking a missing user, or oneself", async () => {
        await givenUsers(oscar);
        await expect(tx(db => BlockedDAO.insert(db, "oscar", "nobody"))).rejects.toMatchObject({ code: FOREIGN_KEY_VIOLATION });
        await expect(tx(db => BlockedDAO.insert(db, "oscar", "oscar"))).rejects.toMatchObject({ code: CHECK_VIOLATION });
    });

    it("unblocks a user, saying whether it was blocked", async () => {
        await givenUsers(oscar, hugo);
        await givenBlocks(["oscar", "hugo"]);
        expect(await tx(db => BlockedDAO.delete(db, "oscar", "hugo"))).toBe(true);
        expect(await tx(db => BlockedDAO.delete(db, "oscar", "hugo"))).toBe(false);
        expect(await tx(db => BlockedDAO.exists(db, "oscar", "hugo"))).toBe(false);
    });

    it("loses the blocks of a user when it is deleted", async () => {
        await givenUsers(oscar, hugo);
        await givenBlocks(["oscar", "hugo"]);
        await tx(db => UserDAO.deleteByAuthId(db, HUGO));
        expect(await tx(db => BlockedDAO.delete(db, "oscar", "hugo"))).toBe(false);
    });
});
