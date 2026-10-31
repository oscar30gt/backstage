// Calls every VenueDAO method, as the app does (backstage_dev on sisinf_dev), and checks the result.

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { alto, ebro, givenArtists, givenPost, givenUsers, givenVenues, hugo, hugoArtist, hugoPost } from "./utils/sample-data.ts";
import { Database } from "../src/lib/database.ts";
import { DuplicateError } from "../src/lib/daoError.ts";
import { VenueDAO, type VenueSearch } from "../src/tables/venues.ts";

const testDb = useTestDatabase(import.meta.url);

const tx = <T>(work: (db: Database) => Promise<T>): Promise<T> => Database.transaction(work);

describe("reads", () => {

    it("finds a venue, with its coordinates as degrees", async () => {
        await givenVenues(ebro);
        expect(await tx(db => VenueDAO.findById(db, 1))).toEqual(ebro);
        expect(await tx(db => VenueDAO.findById(db, 2))).toBeNull();
    });

    /** The ids of the venues that match the search, in a page of 10 */
    const search = (filter: Partial<VenueSearch>): Promise<number[]> =>
        tx(async db => (await VenueDAO.search(db, { near: null, limit: 10, after: null, ...filter })).map(v => v.id));

    it("lists venues sorted by name, then id", async () => {
        await givenVenues(ebro, alto, { ...ebro, id: 3 });
        expect(await search({})).toEqual([2, 1, 3]);
    });

    it("limits the page and starts it after a venue", async () => {
        await givenVenues(ebro, alto, { ...ebro, id: 3 });
        expect(await search({ limit: 2 })).toEqual([2, 1]);
        expect(await search({ after: 1 })).toEqual([3]);
        expect(await search({ after: 3 })).toEqual([]);
        expect(await search({ after: 99 })).toEqual([]);
    });

    it("finds the venues within a distance of a point", async () => {
        await givenVenues(ebro, alto);
        const near = (maxDistance: number) => ({ near: { center: ebro.coordinates, maxDistance } });
        expect(await search(near(0))).toEqual([1]);
        expect(await search(near(50_000))).toEqual([1]);
        expect(await search(near(100_000))).toEqual([2, 1]);
    });

    it("counts the venues that match the filter, on every page", async () => {
        await givenVenues(ebro, alto);
        await tx(async db => {
            expect(await VenueDAO.count(db, { near: null })).toBe(2);
            expect(await VenueDAO.count(db, { near: { center: alto.coordinates, maxDistance: 1000 } })).toBe(1);
        });
    });
});

describe("writes", () => {

    it("inserts a venue with the given id", async () => {
        await tx(db => VenueDAO.insert(db, alto));
        expect(await tx(db => VenueDAO.findById(db, 2))).toEqual(alto);
    });

    it("rejects a repeated id, saying which one", async () => {
        await givenVenues(ebro);
        await expect(tx(db => VenueDAO.insert(db, { ...alto, id: 1 }))).rejects.toThrow(DuplicateError);
        await expect(tx(db => VenueDAO.insert(db, { ...alto, id: 1 }))).rejects.toThrow("Couldn't create venue 1");
    });

    it("deletes a venue, keeping its concerts without venue", async () => {
        await givenUsers(hugo);
        await givenArtists(hugoArtist);
        await givenVenues(ebro);
        await givenPost(hugoPost);
        expect(await tx(db => VenueDAO.delete(db, 1))).toBe(true);
        expect(await tx(db => VenueDAO.delete(db, 1))).toBe(false);
        const { rows } = await testDb.admin.query(`SELECT venue FROM sisinf_dev.concerts`);
        expect(rows).toEqual([{ venue: null }]);
    });
});
