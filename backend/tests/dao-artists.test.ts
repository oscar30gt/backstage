// Calls every ArtistDAO method, as the app does (backstage_dev on sisinf_dev), and checks the result.

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { givenArtists, givenFollows, givenUsers, hugo, hugoArtist, marco, marcoArtist, oscar } from "./utils/sample-data.ts";
import { Database, type Transaction } from "../src/persistence/database.ts";
import { ReferenceNotFoundError } from "../src/persistence/errors.ts";
import { ArtistDAO, type ArtistSearch, type ArtistVO } from "../src/persistence/tables/artists.ts";
import { UserDAO } from "../src/persistence/tables/users.ts";

useTestDatabase(import.meta.url);

const tx = <T>(work: (t: Transaction) => Promise<T>): Promise<T> => Database.transaction(work);

describe("reads", () => {

    it("tells whether a user is an artist, also if banned", async () => {
        await givenUsers(oscar, { ...hugo, isBanned: true });
        await givenArtists(hugoArtist);
        expect(await tx(t => ArtistDAO.exists(t, "hugo"))).toBe(true);
        expect(await tx(t => ArtistDAO.exists(t, "oscar"))).toBe(false);
        expect(await tx(t => ArtistDAO.exists(t, "nobody"))).toBe(false);
    });

    it("finds an artist, with every column mapped", async () => {
        await givenUsers(oscar, hugo, marco);
        await givenArtists(hugoArtist, marcoArtist);

        expect(await tx(t => ArtistDAO.findByUsername(t, "hugo"))).toEqual({ ...hugoArtist, followers: 0 });
        expect(await tx(t => ArtistDAO.findByUsername(t, "marco"))).toEqual({ ...marcoArtist, followers: 0 });
    });

    it("counts the followers of an artist that are not banned", async () => {
        await givenUsers(oscar, hugo, { ...marco, isBanned: true });
        await givenArtists(hugoArtist);
        await givenFollows(["oscar", "hugo"], ["marco", "hugo"]);
        expect((await tx(t => ArtistDAO.findByUsername(t, "hugo")))?.followers).toBe(1);
        expect((await tx(t => ArtistDAO.search(t, { query: null, limit: 10, after: null })))[0].followers).toBe(1);
        expect((await tx(t => ArtistDAO.update(t, "hugo", { city: "Teruel" })))?.followers).toBe(1);
    });

    it("returns null for a user that is not an artist, or does not exist", async () => {
        await givenUsers(oscar);
        expect(await tx(t => ArtistDAO.findByUsername(t, "oscar"))).toBeNull();
        expect(await tx(t => ArtistDAO.findByUsername(t, "nobody"))).toBeNull();
    });

    it("hides banned artists unless includeBanned is true", async () => {
        await givenUsers({ ...hugo, isBanned: true }, marco);
        await givenArtists(hugoArtist, marcoArtist);
        await tx(async t => {
            expect(await ArtistDAO.findByUsername(t, "hugo")).toBeNull();
            expect(await ArtistDAO.findByUsername(t, "hugo", true)).toEqual({ ...hugoArtist, followers: 0 });
        });
    });

    /** The usernames of the artists that match the search, in a page of 10 */
    const search = (filter: Partial<ArtistSearch>, includeBanned = false): Promise<string[]> =>
        tx(async t => (await ArtistDAO.search(t, { query: null, limit: 10, after: null, ...filter }, includeBanned))
            .map(a => a.username));

    it("searches artists by the username or the name of their user, ignoring case", async () => {
        await givenUsers(oscar, hugo, marco);
        await givenArtists(hugoArtist, marcoArtist);
        expect(await search({})).toEqual(["hugo", "marco"]);
        expect(await search({ query: "BENAVIDES" })).toEqual(["marco"]);
        expect(await search({ query: "hug" })).toEqual(["hugo"]);
        expect(await search({ query: "oscar" })).toEqual([]);
        expect(await search({ query: "%" })).toEqual([]);
    });

    it("limits the page and starts it after a username", async () => {
        await givenUsers(hugo, marco);
        await givenArtists(marcoArtist, hugoArtist);
        expect(await search({})).toEqual(["hugo", "marco"]);
        expect(await search({ limit: 1 })).toEqual(["hugo"]);
        expect(await search({ after: "hugo" })).toEqual(["marco"]);
    });

    it("filters the search by ban, without showing hidden artists", async () => {
        await givenUsers({ ...hugo, isBanned: true }, marco);
        await givenArtists(hugoArtist, marcoArtist);
        expect(await search({})).toEqual(["marco"]);
        expect(await search({ isBanned: true })).toEqual([]);
        expect(await search({}, true)).toEqual(["hugo", "marco"]);
        expect(await search({ isBanned: true }, true)).toEqual(["hugo"]);
        expect(await search({ isBanned: false }, true)).toEqual(["marco"]);
    });

    it("counts the artists that match the filter on every page, without showing hidden artists", async () => {
        await givenUsers({ ...hugo, isBanned: true }, marco);
        await givenArtists(hugoArtist, marcoArtist);
        await tx(async t => {
            expect(await ArtistDAO.count(t, { query: null })).toBe(1);
            expect(await ArtistDAO.count(t, { query: null }, true)).toBe(2);
            expect(await ArtistDAO.count(t, { query: "hug" }, true)).toBe(1);
            expect(await ArtistDAO.count(t, { query: "nobody" })).toBe(0);
        });
    });
});

describe("writes", () => {

    it("inserts an artist profile for an existing user", async () => {
        await givenUsers(oscar);
        const artist: ArtistVO = { username: "oscar", biography: null, city: "Teruel" };
        expect(await tx(t => ArtistDAO.insert(t, artist))).toBe(true);
        expect(await tx(t => ArtistDAO.findByUsername(t, "oscar"))).toEqual({ ...artist, followers: 0 });
    });

    it("does not insert a second artist profile, saying so", async () => {
        await givenUsers(hugo);
        await givenArtists(hugoArtist);
        expect(await tx(t => ArtistDAO.insert(t, hugoArtist))).toBe(false);
    });

    it("rejects the artist profile of a user that does not exist", async () => {
        await expect(tx(t => ArtistDAO.insert(t, hugoArtist))).rejects.toBeInstanceOf(ReferenceNotFoundError);
    });

    it("updates only the given fields, and returns the artist", async () => {
        await givenUsers(hugo);
        await givenArtists(hugoArtist);
        const updated = { ...hugoArtist, biography: null, followers: 0 };
        expect(await tx(t => ArtistDAO.update(t, "hugo", { biography: null }))).toEqual(updated);
        expect(await tx(t => ArtistDAO.findByUsername(t, "hugo"))).toEqual(updated);
        expect(await tx(t => ArtistDAO.update(t, "hugo", { city: "Teruel" }))).toEqual({ ...updated, city: "Teruel" });
    });

    it("returns null when updating a user that is not an artist", async () => {
        await givenUsers(oscar);
        expect(await tx(t => ArtistDAO.update(t, "oscar", { city: "Teruel" }))).toBeNull();
    });

    it("loses the artist profile when its user is deleted", async () => {
        await givenUsers(hugo);
        await givenArtists(hugoArtist);
        await tx(t => UserDAO.delete(t, "hugo"));
        expect(await tx(t => ArtistDAO.findByUsername(t, "hugo", true))).toBeNull();
    });
});
