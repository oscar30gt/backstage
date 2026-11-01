// Calls every ArtistDAO method, as the app does (backstage_dev on sisinf_dev), and checks the result.

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { HUGO, givenArtists, givenFollows, givenUsers, hugo, hugoArtist, marco, marcoArtist, oscar } from "./utils/sample-data.ts";
import { Database } from "../src/lib/database.ts";
import { DuplicateError } from "../src/lib/daoError.ts";
import { ArtistDAO, type ArtistSearch } from "../src/tables/artists.ts";
import { UserDAO } from "../src/tables/users.ts";

useTestDatabase(import.meta.url);

/** PostgreSQL error code (SQLSTATE) of a foreign key violation */
const FOREIGN_KEY_VIOLATION = "23503";

const tx = <T>(work: (db: Database) => Promise<T>): Promise<T> => Database.transaction(work);

describe("reads", () => {

    it("finds an artist, with every column mapped", async () => {
        await givenUsers(oscar, hugo, marco);
        await givenArtists(hugoArtist, marcoArtist);

        expect(await tx(db => ArtistDAO.findByUsername(db, "hugo"))).toEqual({ ...hugoArtist, followers: 0 });
        expect(await tx(db => ArtistDAO.findByUsername(db, "marco"))).toEqual({ ...marcoArtist, followers: 0 });
    });

    it("counts the followers of an artist that are not banned", async () => {
        await givenUsers(oscar, hugo, { ...marco, isBanned: true });
        await givenArtists(hugoArtist);
        await givenFollows(["oscar", "hugo"], ["marco", "hugo"]);
        expect((await tx(db => ArtistDAO.findByUsername(db, "hugo")))?.followers).toBe(1);
        expect((await tx(db => ArtistDAO.search(db, { query: null, genres: null, limit: 10, after: null })))[0].followers).toBe(1);
        expect((await tx(db => ArtistDAO.update(db, "hugo", { city: "Teruel" })))?.followers).toBe(1);
    });

    it("returns null for a user that is not an artist, or does not exist", async () => {
        await givenUsers(oscar);
        expect(await tx(db => ArtistDAO.findByUsername(db, "oscar"))).toBeNull();
        expect(await tx(db => ArtistDAO.findByUsername(db, "nobody"))).toBeNull();
    });

    it("lists every artist sorted by username", async () => {
        await givenUsers(hugo, marco);
        await givenArtists(marcoArtist, hugoArtist);
        expect(await tx(db => ArtistDAO.findAll(db))).toEqual([hugoArtist, marcoArtist]);
    });

    it("hides banned artists unless includeBanned is true", async () => {
        await givenUsers({ ...hugo, isBanned: true }, marco);
        await givenArtists(hugoArtist, marcoArtist);
        await tx(async db => {
            expect(await ArtistDAO.findByUsername(db, "hugo")).toBeNull();
            expect(await ArtistDAO.findAll(db)).toEqual([marcoArtist]);

            expect(await ArtistDAO.findByUsername(db, "hugo", true)).toEqual({ ...hugoArtist, followers: 0 });
            expect(await ArtistDAO.findAll(db, true)).toEqual([hugoArtist, marcoArtist]);
        });
    });

    /** The usernames of the artists that match the search, in a page of 10 */
    const search = (filter: Partial<ArtistSearch>, includeBanned = false): Promise<string[]> =>
        tx(async db => (await ArtistDAO.search(db, { query: null, genres: null, limit: 10, after: null, ...filter }, includeBanned))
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

    it("finds artists with any of the genres", async () => {
        await givenUsers(hugo, marco);
        await givenArtists(hugoArtist, { ...marcoArtist, genres: ["rock", "pop"] });
        expect(await search({ genres: ["rock"] })).toEqual(["hugo", "marco"]);
        expect(await search({ genres: ["indie", "jazz"] })).toEqual(["hugo"]);
        expect(await search({ genres: ["jazz"] })).toEqual([]);
    });

    it("finds only the artists followed by a user", async () => {
        await givenUsers(oscar, hugo, marco);
        await givenArtists(hugoArtist, marcoArtist);
        await givenFollows(["oscar", "marco"], ["hugo", "marco"]);
        expect(await search({ followedBy: "oscar" })).toEqual(["marco"]);
        expect(await search({ followedBy: "marco" })).toEqual([]);
    });

    it("limits the page and starts it after a username", async () => {
        await givenUsers(hugo, marco);
        await givenArtists(hugoArtist, marcoArtist);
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
        await givenUsers(oscar, { ...hugo, isBanned: true }, marco);
        await givenArtists(hugoArtist, marcoArtist);
        await givenFollows(["oscar", "hugo"], ["oscar", "marco"]);
        await tx(async db => {
            expect(await ArtistDAO.count(db, { query: null, genres: null })).toBe(1);
            expect(await ArtistDAO.count(db, { query: null, genres: null }, true)).toBe(2);
            expect(await ArtistDAO.count(db, { query: null, genres: ["rock"] }, true)).toBe(1);
            expect(await ArtistDAO.count(db, { query: null, genres: null, followedBy: "oscar" })).toBe(1);
            expect(await ArtistDAO.count(db, { query: "nobody", genres: null })).toBe(0);
        });
    });
});

describe("writes", () => {

    it("inserts an artist profile for an existing user", async () => {
        await givenUsers(oscar);
        const artist = { username: "oscar", biography: null, genres: ["jazz"], city: null };
        await tx(db => ArtistDAO.insert(db, artist));
        expect(await tx(db => ArtistDAO.findByUsername(db, "oscar"))).toEqual({ ...artist, followers: 0 });
    });

    it("rejects a second artist profile, saying which user", async () => {
        await givenUsers(hugo);
        await givenArtists(hugoArtist);
        await expect(tx(db => ArtistDAO.insert(db, hugoArtist))).rejects.toThrow(DuplicateError);
        await expect(tx(db => ArtistDAO.insert(db, hugoArtist))).rejects.toThrow(`Couldn't create artist "hugo"`);
    });

    it("rejects the artist profile of a user that does not exist", async () => {
        await expect(tx(db => ArtistDAO.insert(db, hugoArtist))).rejects.toMatchObject({ code: FOREIGN_KEY_VIOLATION });
    });

    it("updates only the given fields, and returns the artist", async () => {
        await givenUsers(hugo);
        await givenArtists(hugoArtist);
        const updated = { ...hugoArtist, biography: null, genres: ["jazz"], followers: 0 };
        expect(await tx(db => ArtistDAO.update(db, "hugo", { biography: null, genres: ["jazz"] }))).toEqual(updated);
        expect(await tx(db => ArtistDAO.findByUsername(db, "hugo"))).toEqual(updated);
        expect(await tx(db => ArtistDAO.update(db, "hugo", { city: "Teruel" }))).toEqual({ ...updated, city: "Teruel" });
    });

    it("returns null when updating a user that is not an artist", async () => {
        await givenUsers(oscar);
        expect(await tx(db => ArtistDAO.update(db, "oscar", { city: "Teruel" }))).toBeNull();
    });

    it("loses the artist profile when its user is deleted", async () => {
        await givenUsers(hugo);
        await givenArtists(hugoArtist);
        await tx(db => UserDAO.deleteByAuthId(db, HUGO));
        expect(await tx(db => ArtistDAO.findByUsername(db, "hugo", true))).toBeNull();
    });
});
