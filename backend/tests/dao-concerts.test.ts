// Calls every ConcertDAO method, as the app does (backstage_dev on sisinf_dev), and checks the result.

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import {
    alto, ebro, ebroConcert, givenArtists, givenPost, givenUsers, givenVenues, hugo, hugoArtist, hugoPost, marco, marcoArtist,
} from "./utils/sample-data.ts";
import { Database } from "../src/lib/database.ts";
import { ConcertDAO, type ConcertFilter, type ConcertSearch } from "../src/tables/concerts.ts";
import { PostDAO } from "../src/tables/posts.ts";
import { UserDAO } from "../src/tables/users.ts";
import { VenueDAO } from "../src/tables/venues.ts";

useTestDatabase(import.meta.url);

/** PostgreSQL error codes (SQLSTATE) of the constraint violations */
const FOREIGN_KEY_VIOLATION = "23503";
const CHECK_VIOLATION = "23514";

const tx = <T>(work: (db: Database) => Promise<T>): Promise<T> => Database.transaction(work);

/** hugo and marco as artists, and the venues ebro and alto */
async function givenArtistsAndVenues(): Promise<void> {
    await givenUsers(hugo, marco);
    await givenArtists(hugoArtist, marcoArtist);
    await givenVenues(ebro, alto);
}

/** A filter that matches every concert */
const ALL: ConcertFilter = { post: null, venue: null, near: null, startsFrom: null, startsUntil: null };

/** The ids of the concerts that match the search, in a page of 10 */
const search = (filter: Partial<ConcertSearch>): Promise<number[]> =>
    tx(async db => (await ConcertDAO.search(db, { ...ALL, limit: 10, after: null, ...filter })).map(c => c.id));

describe("reads", () => {

    it("finds a concert, with every column mapped", async () => {
        await givenArtistsAndVenues();
        const full = { venue: 1, startTime: "2027-03-01T20:00:00", endTime: "2027-03-01T23:30:00", minPrice: 10, maxPrice: 25, ticketsUrl: "https://example.com/t" };
        const post = await givenPost(hugoPost, [full]);
        expect(await tx(db => ConcertDAO.findById(db, 1))).toEqual({ ...full, id: 1, post });
        expect(await tx(db => ConcertDAO.findById(db, 2))).toBeNull();
    });

    it("finds a concert without venue once its venue is deleted", async () => {
        await givenArtistsAndVenues();
        await givenPost(hugoPost);
        await tx(db => VenueDAO.delete(db, 1));
        expect((await tx(db => ConcertDAO.findById(db, 1)))?.venue).toBeNull();
    });

    it("hides the concerts of the posts of banned artists, unless includeBanned is true when finding one", async () => {
        await givenArtistsAndVenues();
        await givenPost(hugoPost);
        await tx(db => UserDAO.setBanned(db, "hugo", true));
        expect(await tx(db => ConcertDAO.findById(db, 1))).toBeNull();
        expect((await tx(db => ConcertDAO.findById(db, 1, true)))?.id).toBe(1);
        expect(await search({})).toEqual([]);
        expect(await tx(db => ConcertDAO.count(db, ALL))).toBe(0);
    });

    it("finds the concerts with the given ids, leaving out missing ones and those of banned artists", async () => {
        await givenArtistsAndVenues();
        await givenPost(hugoPost, [ebroConcert, ebroConcert]);
        await givenPost({ ...hugoPost, owner: "marco" });
        const found = async () => (await tx(db => ConcertDAO.findAllById(db, [3, 1, 99]))).map(c => c.id).sort();
        expect(await found()).toEqual([1, 3]);
        expect(await tx(db => ConcertDAO.findAllById(db, []))).toEqual([]);
        await tx(db => UserDAO.setBanned(db, "marco", true));
        expect(await found()).toEqual([1]);
    });

    it("lists concerts by start time, then id, limiting the page and starting it after a concert", async () => {
        await givenArtistsAndVenues();
        const late = { ...ebroConcert, startTime: "2027-02-01T20:00:00" };
        await givenPost(hugoPost, [late, ebroConcert, ebroConcert]);
        expect(await search({})).toEqual([2, 3, 1]);
        expect(await search({ limit: 2 })).toEqual([2, 3]);
        expect(await search({ after: 3 })).toEqual([1]);
        expect(await search({ after: 99 })).toEqual([]);
    });

    it("finds the concerts of a post, at a venue, near a point, and starting between two days", async () => {
        await givenArtistsAndVenues();
        const first = await givenPost(hugoPost, [ebroConcert, { ...ebroConcert, venue: 2, startTime: "2027-01-16T00:00:00" }]);
        await givenPost({ ...hugoPost, owner: "marco" }, [{ ...ebroConcert, startTime: "2027-01-14T23:59:59" }]);
        expect(await search({ post: first })).toEqual([1, 2]);
        expect(await search({ venue: 2 })).toEqual([2]);
        expect(await search({ near: { center: ebro.coordinates, maxDistance: 1000 } })).toEqual([3, 1]);
        expect(await search({ startsFrom: "2027-01-15", startsUntil: "2027-01-15" })).toEqual([1]);
        expect(await search({ startsFrom: "2027-01-16" })).toEqual([2]);
        expect(await search({ startsUntil: "2027-01-14" })).toEqual([3]);
    });

    it("counts the concerts that match the filter, on every page", async () => {
        await givenArtistsAndVenues();
        await givenPost(hugoPost, [ebroConcert, { ...ebroConcert, venue: 2 }]);
        await tx(async db => {
            expect(await ConcertDAO.count(db, ALL)).toBe(2);
            expect(await ConcertDAO.count(db, { ...ALL, venue: 2 })).toBe(1);
        });
    });
});

describe("writes", () => {

    it("inserts the concerts, and returns their ids", async () => {
        await givenArtistsAndVenues();
        const post = (await tx(db => PostDAO.insert(db, hugoPost))).id;
        expect(await tx(db => ConcertDAO.insertAll(db, [{ ...ebroConcert, post }, { ...ebroConcert, post }]))).toEqual([1, 2]);
        expect(await search({ post })).toEqual([1, 2]);
    });

    it("rejects a concert at a venue that does not exist, or ending before it starts", async () => {
        await givenArtistsAndVenues();
        const post = (await tx(db => PostDAO.insert(db, hugoPost))).id;
        await expect(tx(db => ConcertDAO.insertAll(db, [{ ...ebroConcert, post, venue: 9 }])))
            .rejects.toMatchObject({ code: FOREIGN_KEY_VIOLATION, constraint: "concerts_venue_fkey" });
        await expect(tx(db => ConcertDAO.insertAll(db, [{ ...ebroConcert, post, endTime: "2027-01-15T20:00:00" }])))
            .rejects.toMatchObject({ code: CHECK_VIOLATION });
    });
});
