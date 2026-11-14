// The Dates section of API_REFERENCE.md: the dates (concerts) of the posts, which are only read.

import { describe, expect, it, vi } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { startApi } from "./utils/api.ts";
import {
    OSCAR, admin, alto, ebroConcert, givenArtists, givenPost, givenUsers, hugo, hugoArtist, hugoPost, marco, marcoArtist, plaza,
} from "./utils/sample-data.ts";

vi.mock("../src/lib/supabase.ts", () => import("./utils/supabase-mock.ts"));

useTestDatabase(import.meta.url);
const request = startApi();

/** hugo and marco as artists */
async function givenWorld(): Promise<void> {
    await givenUsers(hugo, marco);
    await givenArtists(hugoArtist, marcoArtist);
}

/** What the API should answer about the venue ebro */
const ebroVenue = { name: "Sala del Ebro", location: { lat: 41.6488, lng: -0.8891 }, meta: { osmId: 1, city: "Zaragoza", country: "Spain" } };

/** What the API should answer about a date made from ebroConcert */
const ebroDate = (id: number, post: number) => ({
    id, post, venue: ebroVenue, startTime: "2027-01-15T21:00:00", endTime: null, minPrice: null, maxPrice: null, ticketsUrl: null,
});

const ids = (res: { body: { dates: { id: number }[] } }) => res.body.dates.map(d => d.id);

describe("GET /dates", () => {

    it("lists every date by start time, with the total", async () => {
        await givenWorld();
        const post = await givenPost(hugoPost, [{ ...ebroConcert, startTime: "2027-02-01T20:00:00" }, ebroConcert]);
        const res = await request("GET", "/dates");
        expect(res.status).toBe(200);
        expect(res.body.dates[0]).toEqual(ebroDate(2, post));
        expect([ids(res), res.body.total, res.body.nextCursor]).toEqual([[2, 1], 2, null]);
    });

    it("pages with limit and the cursor, keeping the total of every page", async () => {
        await givenWorld();
        await givenPost(hugoPost, [ebroConcert, ebroConcert]);
        const first = await request("GET", "/dates?limit=1");
        expect([ids(first), first.body.total, first.body.nextCursor]).toEqual([[1], 2, 1]);
        const second = await request("GET", "/dates?limit=1&after=1");
        expect([ids(second), second.body.total, second.body.nextCursor]).toEqual([[2], 2, null]);
    });

    it("filters by distance and start day, leaving custom venues out of the distance filter", async () => {
        await givenWorld();
        await givenPost(hugoPost, [ebroConcert, { ...ebroConcert, venue: alto, startTime: "2027-01-16T20:00:00" }, { ...ebroConcert, venue: plaza }]);
        expect(ids(await request("GET", "/dates?location=41.6488,-0.8891&max_distance=1000"))).toEqual([1]);
        expect(ids(await request("GET", "/dates?location=41.6488,-0.8891&max_distance=10000000"))).toEqual([1, 2]);
        expect(ids(await request("GET", "/dates?starts_after=2027-01-16"))).toEqual([2]);
        expect(ids(await request("GET", "/dates?starts_before=2027-01-15"))).toEqual([1, 3]);
    });

    it("hides the dates of the posts of banned artists, even from admins", async () => {
        await givenUsers(admin, { ...hugo, isBanned: true });
        await givenArtists(hugoArtist);
        await givenPost(hugoPost);
        expect((await request("GET", "/dates", { token: OSCAR })).body).toEqual({ dates: [], total: 0, nextCursor: null });
    });

    it("answers 400 if a parameter is not valid, or one is repeated", async () => {
        for (const query of [
            "limit=abc", "after=abc", "location=41,0", "max_distance=10",
            "starts_after=2027-02-30", "starts_before=tomorrow", "limit=1&limit=2",
        ]) {
            expect((await request("GET", `/dates?${query}`)).status, query).toBe(400);
        }
    });
});

describe("GET /dates/:id", () => {

    it("returns the date, with its venue, and a custom venue without location nor meta", async () => {
        await givenUsers(hugo);
        await givenArtists(hugoArtist);
        const post = await givenPost(hugoPost, [ebroConcert, { ...ebroConcert, venue: plaza }]);
        expect(await request("GET", "/dates/1")).toEqual({ status: 200, body: { date: ebroDate(1, post) } });
        expect((await request("GET", "/dates/2")).body).toEqual({ date: { ...ebroDate(2, post), venue: { name: "Bar de la plaza", location: null, meta: null } } });
    });

    it("answers 404 if there is no such date, the id is not valid, or its artist is banned", async () => {
        await givenUsers({ ...hugo, isBanned: true });
        await givenArtists(hugoArtist);
        await givenPost(hugoPost);
        for (const path of ["/dates/1", "/dates/9", "/dates/abc"]) {
            expect(await request("GET", path), path).toEqual({ status: 404, body: { error: "Date not found" } });
        }
    });

    it("finds the dates of banned artists for admins", async () => {
        await givenUsers(admin, { ...hugo, isBanned: true });
        await givenArtists(hugoArtist);
        const post = await givenPost(hugoPost);
        expect(await request("GET", "/dates/1", { token: OSCAR })).toEqual({ status: 200, body: { date: ebroDate(1, post) } });
    });
});

describe("GET /posts/:id/dates", () => {

    it("lists the dates of the post by start time, one page at a time, with the total", async () => {
        await givenWorld();
        await givenPost(hugoPost);
        const post = await givenPost(hugoPost, [{ ...ebroConcert, startTime: "2027-02-01T20:00:00" }, ebroConcert, ebroConcert]);
        const all = await request("GET", `/posts/${post}/dates`);
        expect(all.status).toBe(200);
        expect(all.body.dates[0]).toEqual(ebroDate(3, post));
        expect([ids(all), all.body.total, all.body.nextCursor]).toEqual([[3, 4, 2], 3, null]);

        const first = await request("GET", `/posts/${post}/dates?limit=2`);
        expect([ids(first), first.body.total, first.body.nextCursor]).toEqual([[3, 4], 3, 4]);
        const second = await request("GET", `/posts/${post}/dates?limit=2&after=4`);
        expect([ids(second), second.body.total, second.body.nextCursor]).toEqual([[2], 3, null]);
    });

    it("answers 404 if there is no such post, or its artist is banned", async () => {
        await givenUsers({ ...hugo, isBanned: true });
        await givenArtists(hugoArtist);
        const post = await givenPost(hugoPost);
        for (const path of [`/posts/${post}/dates`, "/posts/9/dates", "/posts/abc/dates"]) {
            expect(await request("GET", path), path).toEqual({ status: 404, body: { error: "Post not found" } });
        }
    });

    it("answers 400 if limit or after are not valid", async () => {
        await givenWorld();
        const post = await givenPost(hugoPost);
        for (const query of ["limit=abc", "after=abc", "after=1&after=2"]) {
            expect((await request("GET", `/posts/${post}/dates?${query}`)).status, query).toBe(400);
        }
    });
});
