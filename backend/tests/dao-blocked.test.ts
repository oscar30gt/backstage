// Calls every BlockedDAO method, as the app does (backstage_dev on sisinf_dev), and checks the result.
// The lists of blocked users are read with UserDAO.search (blockedBy), and the rest of the DAOs hide
// the content of the blocks (see api-blocks).

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { givenArtists, givenBlocks, givenFollows, givenUsers, hugo, hugoArtist, marco, marcoArtist, oscar } from "./utils/sample-data.ts";
import { Database, type Transaction } from "../src/persistence/database.ts";
import { InvalidValueError, ReferenceNotFoundError } from "../src/persistence/errors.ts";
import { BlockedDAO } from "../src/persistence/tables/blocked.ts";
import { FollowingDAO } from "../src/persistence/tables/following.ts";
import { UserDAO } from "../src/persistence/tables/users.ts";

useTestDatabase(import.meta.url);

const tx = <T>(work: (t: Transaction) => Promise<T>): Promise<T> => Database.transaction(work);

describe("reads", () => {

    it("says whether a user blocks another one", async () => {
        await givenUsers(oscar, hugo);
        await givenBlocks(["oscar", "hugo"]);
        expect(await tx(t => BlockedDAO.exists(t, "oscar", "hugo"))).toBe(true);
        expect(await tx(t => BlockedDAO.exists(t, "hugo", "oscar"))).toBe(false);
    });

    it("lists the users a user blocks, with when, through UserDAO.search", async () => {
        await givenUsers(oscar, hugo, marco);
        await givenBlocks(["oscar", "marco"], ["oscar", "hugo"], ["hugo", "oscar"]);
        const blocked = await tx(t => UserDAO.search(t, { query: null, limit: 10, after: null, blockedBy: "oscar" }));
        expect(blocked.map(u => u.username)).toEqual(["hugo", "marco"]);
        expect(blocked.every(u => u.relationDate instanceof Date)).toBe(true);
        expect(await tx(t => UserDAO.count(t, { query: null, blockedBy: "oscar" }))).toBe(2);
    });

    it("tells which users block the viewer", async () => {
        await givenUsers(oscar, hugo, marco);
        await givenBlocks(["hugo", "oscar"]);
        expect((await tx(t => UserDAO.findByUsername(t, "hugo", false, "oscar")))?.blocksViewer).toBe(true);
        expect((await tx(t => UserDAO.findByUsername(t, "oscar", false, "hugo")))?.blocksViewer).toBe(false);
        expect((await tx(t => UserDAO.findByUsername(t, "hugo")))?.blocksViewer).toBe(false);
        const found = await tx(t => UserDAO.findAllByUsername(t, ["hugo", "marco"], "oscar"));
        expect(found.map(u => [u.username, u.blocksViewer]).sort()).toEqual([["hugo", true], ["marco", false]]);
        const listed = await tx(t => UserDAO.search(t, { query: null, limit: 10, after: null, viewer: "oscar" }));
        expect(listed.map(u => [u.username, u.blocksViewer])).toEqual([["hugo", true], ["marco", false], ["oscar", false]]);
    });
});

describe("writes", () => {

    it("blocks a user", async () => {
        await givenUsers(oscar, hugo);
        await tx(t => BlockedDAO.insert(t, "oscar", "hugo"));
        expect(await tx(t => BlockedDAO.exists(t, "oscar", "hugo"))).toBe(true);
    });

    it("removes the follows between both users, in either direction", async () => {
        await givenUsers(oscar, hugo, marco);
        await givenArtists(hugoArtist, marcoArtist);
        await givenFollows(["hugo", "marco"], ["marco", "hugo"], ["oscar", "hugo"]);
        await tx(t => BlockedDAO.insert(t, "hugo", "marco"));
        expect(await tx(t => FollowingDAO.exists(t, "hugo", "marco"))).toBe(false);
        expect(await tx(t => FollowingDAO.exists(t, "marco", "hugo"))).toBe(false);
        expect(await tx(t => FollowingDAO.exists(t, "oscar", "hugo"))).toBe(true);
    });

    it("does not repeat a block, saying so", async () => {
        await givenUsers(oscar, hugo);
        await givenBlocks(["oscar", "hugo"]);
        expect(await tx(t => BlockedDAO.insert(t, "oscar", "hugo"))).toBe(false);
    });

    it("rejects blocking a missing user, or oneself", async () => {
        await givenUsers(oscar);
        await expect(tx(t => BlockedDAO.insert(t, "oscar", "nobody"))).rejects.toBeInstanceOf(ReferenceNotFoundError);
        await expect(tx(t => BlockedDAO.insert(t, "oscar", "oscar"))).rejects.toBeInstanceOf(InvalidValueError);
    });

    it("unblocks a user, saying whether it was blocked", async () => {
        await givenUsers(oscar, hugo);
        await givenBlocks(["oscar", "hugo"]);
        expect(await tx(t => BlockedDAO.delete(t, "oscar", "hugo"))).toBe(true);
        expect(await tx(t => BlockedDAO.delete(t, "oscar", "hugo"))).toBe(false);
        expect(await tx(t => BlockedDAO.exists(t, "oscar", "hugo"))).toBe(false);
    });

    it("loses the blocks of a user when it is deleted", async () => {
        await givenUsers(oscar, hugo);
        await givenBlocks(["oscar", "hugo"]);
        await tx(t => UserDAO.delete(t, "hugo"));
        expect(await tx(t => BlockedDAO.delete(t, "oscar", "hugo"))).toBe(false);
    });
});
