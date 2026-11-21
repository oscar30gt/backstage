// Calls every ConcertDAO method, as the app does (backstage_dev on sisinf_dev), and checks the result.

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import {
    alto, ebro, ebroConcert, givenArtists, givenPost, givenUsers, hugo, hugoArtist, hugoPost, marco, marcoArtist, plaza,
} from "./utils/sample-data.ts";
import { Database, type Transaction } from "../src/persistence/database.ts";
import { InvalidValueError } from "../src/persistence/errors.ts";
import { ConcertDAO, type ConcertFilter, type ConcertSearch } from "../src/persistence/tables/concerts.ts";
import { PostDAO } from "../src/persistence/tables/posts.ts";
import { UserDAO } from "../src/persistence/tables/users.ts";

useTestDatabase(import.meta.url);

const tx = <T>(work: (t: Transaction) => Promise<T>): Promise<T> => Database.transaction(work);

/** hugo and marco as artists */
async function givenTheArtists(): Promise<void> {
    await givenUsers(hugo, marco);
    await givenArtists(hugoArtist, marcoArtist);
}

/** A filter that matches every concert */
const ALL: ConcertFilter = { post: null, near: null, startsFrom: null, startsUntil: null };

/** The ids of the concerts that match the search, in a page of 10 */
const search = (filter: Partial<ConcertSearch>): Promise<number[]> =>
    tx(async t => (await ConcertDAO.search(t, { ...ALL, limit: 10, after: null, ...filter })).map(c => c.id));

describe("reads", () => {

    it("finds a concert, with every column mapped", async () => {
        await givenTheArtists();
        const full = { venue: ebro, startTime: "2027-03-01T20:00:00", endTime: "2027-03-01T23:30:00", minPrice: 10, maxPrice: 25, ticketsUrl: "https://example.com/t" };
        const post = await givenPost(hugoPost, [full]);
        expect(await tx(t => ConcertDAO.findById(t, 1))).toEqual({ ...full, id: 1, post });
        expect(await tx(t => ConcertDAO.findById(t, 2))).toBeNull();
    });

    it("finds a concert at a custom venue, without location nor meta", async () => {
        await givenTheArtists();
        await givenPost(hugoPost, [{ ...ebroConcert, venue: plaza }]);
        expect((await tx(t => ConcertDAO.findById(t, 1)))?.venue).toEqual(plaza);
    });

    it("hides the concerts of the posts of banned artists, unless includeBanned is true when finding one", async () => {
        await givenTheArtists();
        await givenPost(hugoPost);
        await tx(t => UserDAO.setBanned(t, "hugo", true));
        expect(await tx(t => ConcertDAO.findById(t, 1))).toBeNull();
        expect((await tx(t => ConcertDAO.findById(t, 1, true)))?.id).toBe(1);
        expect(await search({})).toEqual([]);
        expect(await tx(t => ConcertDAO.count(t, ALL))).toBe(0);
    });

    it("finds the concerts with the given ids, leaving out missing ones and those of banned artists", async () => {
        await givenTheArtists();
        await givenPost(hugoPost, [ebroConcert, ebroConcert]);
        await givenPost({ ...hugoPost, owner: "marco" });
        const found = async () => (await tx(t => ConcertDAO.findAllById(t, [3, 1, 99]))).map(c => c.id).sort();
        expect(await found()).toEqual([1, 3]);
        expect(await tx(t => ConcertDAO.findAllById(t, []))).toEqual([]);
        await tx(t => UserDAO.setBanned(t, "marco", true));
        expect(await found()).toEqual([1]);
    });

    it("lists concerts by start time, then id, limiting the page and starting it after a concert", async () => {
        await givenTheArtists();
        const late = { ...ebroConcert, startTime: "2027-02-01T20:00:00" };
        await givenPost(hugoPost, [late, ebroConcert, ebroConcert]);
        expect(await search({})).toEqual([2, 3, 1]);
        expect(await search({ limit: 2 })).toEqual([2, 3]);
        expect(await search({ after: 3 })).toEqual([1]);
        expect(await search({ after: 99 })).toEqual([]);
    });

    it("finds the concerts of a post, near a point, and starting between two days", async () => {
        await givenTheArtists();
        const first = await givenPost(hugoPost, [ebroConcert, { ...ebroConcert, venue: alto, startTime: "2027-01-16T00:00:00" }]);
        await givenPost({ ...hugoPost, owner: "marco" }, [{ ...ebroConcert, startTime: "2027-01-14T23:59:59" }]);
        expect(await search({ post: first })).toEqual([1, 2]);
        expect(await search({ near: { center: ebro.location!, maxDistance: 1000 } })).toEqual([3, 1]);
        expect(await search({ near: { center: alto.location!, maxDistance: 1000 } })).toEqual([2]);
        expect(await search({ startsFrom: "2027-01-15", startsUntil: "2027-01-15" })).toEqual([1]);
        expect(await search({ startsFrom: "2027-01-16" })).toEqual([2]);
        expect(await search({ startsUntil: "2027-01-14" })).toEqual([3]);
    });

    it("counts the concerts that match the filter, on every page", async () => {
        await givenTheArtists();
        await givenPost(hugoPost, [ebroConcert, { ...ebroConcert, venue: alto }]);
        await tx(async t => {
            expect(await ConcertDAO.count(t, ALL)).toBe(2);
            expect(await ConcertDAO.count(t, { ...ALL, near: { center: alto.location!, maxDistance: 1000 } })).toBe(1);
        });
    });
});

describe("writes", () => {

    it("inserts the concerts, and returns their ids", async () => {
        await givenTheArtists();
        const post = (await tx(t => PostDAO.insert(t, hugoPost))).id;
        expect(await tx(t => ConcertDAO.insertAll(t, [{ ...ebroConcert, post }, { ...ebroConcert, post }]))).toEqual([1, 2]);
        expect(await search({ post })).toEqual([1, 2]);
    });

    it("rejects a tickets URL over 512 characters", async () => {
        await givenTheArtists();
        const post = (await tx(t => PostDAO.insert(t, hugoPost))).id;
        expect(await tx(t => ConcertDAO.insertAll(t, [{ ...ebroConcert, post, ticketsUrl: "x".repeat(512) }]))).toEqual([1]);
        await expect(tx(t => ConcertDAO.insertAll(t, [{ ...ebroConcert, post, ticketsUrl: "x".repeat(513) }])))
            .rejects.toMatchObject({ rule: "url_length" });
    });

    it("never finds a concert at a custom venue near a point", async () => {
        await givenTheArtists();
        await givenPost(hugoPost, [{ ...ebroConcert, venue: plaza }, ebroConcert]);
        expect(await search({ near: { center: ebro.location!, maxDistance: 1e7 } })).toEqual([2]);
    });

    it("rejects a concert with a venue meta above 1 KB, or ending before it starts", async () => {
        await givenTheArtists();
        const post = (await tx(t => PostDAO.insert(t, hugoPost))).id;
        await expect(tx(t => ConcertDAO.insertAll(t, [{ ...ebroConcert, post, venue: { ...ebro, meta: { note: "x".repeat(1024) } } }])))
            .rejects.toMatchObject({ rule: "concerts_venue_meta" });
        await expect(tx(t => ConcertDAO.insertAll(t, [{ ...ebroConcert, post, endTime: "2027-01-15T20:00:00" }])))
            .rejects.toBeInstanceOf(InvalidValueError);
    });
});
