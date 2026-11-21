// The Been and wanna go section of API_REFERENCE.md: the dates a user has been to, or wants to go to.

import { describe, expect, it, vi } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { ISO_DATE, startApi } from "./utils/api.ts";
import { HUGO, MARCO, NEWCOMER, OSCAR, admin, givenHugoPost, givenPost, givenUsers, hugoPost } from "./utils/sample-data.ts";
import { Database } from "../src/persistence/database.ts";
import { UserDAO } from "../src/persistence/tables/users.ts";

vi.mock("../src/lib/supabase.ts", () => import("./utils/supabase-mock.ts"));

useTestDatabase(import.meta.url);
const request = startApi();

const ban = (username: string) => Database.transaction(t => UserDAO.setBanned(t, username, true));

describe("GET, POST and DELETE /dates/:id/been", () => {

    it("marks and unmarks a date as been, with an optional rating, and says whether it is marked", async () => {
        await givenHugoPost();
        expect(await request("GET", "/dates/1/been", { token: OSCAR })).toEqual({ status: 200, body: { been: false, rating: null } });
        expect(await request("POST", "/dates/1/been", { token: OSCAR, body: { rating: 4 } })).toEqual({ status: 204, body: null });
        expect((await request("GET", "/dates/1/been", { token: OSCAR })).body).toEqual({ been: true, rating: 4 });
        expect(await request("POST", "/dates/1/been", { token: MARCO })).toEqual({ status: 204, body: null });
        expect(await request("DELETE", "/dates/1/been", { token: OSCAR })).toEqual({ status: 204, body: null });
        expect((await request("GET", "/dates/1/been", { token: OSCAR })).body).toEqual({ been: false, rating: null });
    });

    it("answers 400 if the rating is not 1 to 5 or null", async () => {
        await givenHugoPost();
        for (const rating of [0, 6, 2.5, "3"]) {
            expect((await request("POST", "/dates/1/been", { token: OSCAR, body: { rating } })).status, String(rating)).toBe(400);
        }
    });

    it("answers 409 to mark twice, or to unmark a date not marked", async () => {
        await givenHugoPost();
        await request("POST", "/dates/1/been", { token: OSCAR });
        expect((await request("POST", "/dates/1/been", { token: OSCAR, body: { rating: 5 } })).status).toBe(409);
        expect((await request("DELETE", "/dates/1/been", { token: MARCO })).status).toBe(409);
    });

    it("answers 401 without token, 403 to banned users and 404 if the user has not signed up or the date is not found", async () => {
        await givenHugoPost();
        for (const method of ["GET", "POST", "DELETE"]) {
            expect((await request(method, "/dates/1/been")).status, method).toBe(401);
            expect((await request(method, "/dates/1/been", { token: NEWCOMER })).status, method).toBe(404);
            expect(await request(method, "/dates/9/been", { token: OSCAR }), method).toEqual({ status: 404, body: { error: "Date not found" } });
        }
        await ban("oscar");
        expect((await request("POST", "/dates/1/been", { token: OSCAR })).status).toBe(403);
        await ban("hugo");
        expect((await request("GET", "/dates/1/been", { token: MARCO })).status).toBe(404);
    });
});

describe("GET, POST and DELETE /dates/:id/wannago", () => {

    it("marks and unmarks a date as wannago, and says whether it is marked", async () => {
        await givenHugoPost();
        expect(await request("GET", "/dates/1/wannago", { token: OSCAR })).toEqual({ status: 200, body: { wannago: false } });
        expect(await request("POST", "/dates/1/wannago", { token: OSCAR })).toEqual({ status: 204, body: null });
        expect((await request("GET", "/dates/1/wannago", { token: OSCAR })).body).toEqual({ wannago: true });
        expect(await request("DELETE", "/dates/1/wannago", { token: OSCAR })).toEqual({ status: 204, body: null });
    });

    it("answers 409 to mark twice, or to unmark a date not marked", async () => {
        await givenHugoPost();
        await request("POST", "/dates/1/wannago", { token: OSCAR });
        expect((await request("POST", "/dates/1/wannago", { token: OSCAR })).status).toBe(409);
        expect((await request("DELETE", "/dates/1/wannago", { token: MARCO })).status).toBe(409);
    });

    it("answers 401 without token, 403 to banned users and 404 if the user has not signed up or the date is not found", async () => {
        await givenHugoPost();
        for (const method of ["GET", "POST", "DELETE"]) {
            expect((await request(method, "/dates/1/wannago")).status, method).toBe(401);
            expect((await request(method, "/dates/1/wannago", { token: NEWCOMER })).status, method).toBe(404);
            expect((await request(method, "/dates/9/wannago", { token: OSCAR })).status, method).toBe(404);
        }
        await ban("oscar");
        expect((await request("POST", "/dates/1/wannago", { token: OSCAR })).status).toBe(403);
    });
});

describe("GET /dates/:id/beens", () => {

    it("gives the artist of the post who has been and their ratings, one page at a time, and the rest how many and the average", async () => {
        await givenHugoPost();
        await request("POST", "/dates/1/been", { token: OSCAR, body: { rating: 4 } });
        await request("POST", "/dates/1/been", { token: MARCO });
        await request("POST", "/dates/1/been", { token: HUGO, body: { rating: 5 } });

        expect(await request("GET", "/dates/1/beens", { token: HUGO })).toEqual({
            status: 200,
            body: {
                beens: [{ username: "hugo", rating: 5 }, { username: "marco", rating: null }, { username: "oscar", rating: 4 }],
                avgRating: 4.5, total: 3, nextCursor: null,
            },
        });
        expect((await request("GET", "/dates/1/beens?limit=2", { token: HUGO })).body).toEqual({
            beens: [{ username: "hugo", rating: 5 }, { username: "marco", rating: null }], avgRating: 4.5, total: 3, nextCursor: "marco",
        });
        expect((await request("GET", "/dates/1/beens?limit=2&after=marco", { token: HUGO })).body).toEqual({
            beens: [{ username: "oscar", rating: 4 }], avgRating: 4.5, total: 3, nextCursor: null,
        });

        expect(await request("GET", "/dates/1/beens")).toEqual({ status: 200, body: { total: 3, avgRating: 4.5 } });
        expect((await request("GET", "/dates/1/beens", { token: MARCO })).body).toEqual({ total: 3, avgRating: 4.5 });
        await givenUsers({ ...admin, username: "boss", authId: NEWCOMER });
        expect((await request("GET", "/dates/1/beens", { token: NEWCOMER })).body).toEqual({ total: 3, avgRating: 4.5 });
    });

    it("gives a null average without ratings, and leaves banned users out of the list, the total and the average", async () => {
        await givenHugoPost();
        expect((await request("GET", "/dates/1/beens", { token: HUGO })).body).toEqual({ beens: [], avgRating: null, total: 0, nextCursor: null });
        await request("POST", "/dates/1/been", { token: MARCO });
        expect((await request("GET", "/dates/1/beens")).body).toEqual({ total: 1, avgRating: null });
        await request("POST", "/dates/1/been", { token: OSCAR, body: { rating: 2 } });
        await ban("oscar");
        expect((await request("GET", "/dates/1/beens", { token: HUGO })).body).toEqual({
            beens: [{ username: "marco", rating: null }], avgRating: null, total: 1, nextCursor: null,
        });
    });

    it("answers 400 if limit is not valid, 401 if the token is invalid and 404 if the date is not found", async () => {
        await givenHugoPost();
        expect((await request("GET", "/dates/1/beens?limit=abc")).status).toBe(400);
        expect((await request("GET", "/dates/1/beens", { token: "bad" })).status).toBe(401);
        expect(await request("GET", "/dates/9/beens")).toEqual({ status: 404, body: { error: "Date not found" } });
        await ban("hugo");
        expect((await request("GET", "/dates/1/beens")).status).toBe(404);
    });
});

describe("GET /dates/:id/wannagos", () => {

    it("gives the artist of the post the usernames of who wants to go, one page at a time, and the rest only how many", async () => {
        await givenHugoPost();
        await request("POST", "/dates/1/wannago", { token: OSCAR });
        await request("POST", "/dates/1/wannago", { token: MARCO });

        expect(await request("GET", "/dates/1/wannagos", { token: HUGO })).toEqual({
            status: 200, body: { wannagos: ["marco", "oscar"], total: 2, nextCursor: null },
        });
        expect((await request("GET", "/dates/1/wannagos?limit=1", { token: HUGO })).body).toEqual({ wannagos: ["marco"], total: 2, nextCursor: "marco" });
        expect((await request("GET", "/dates/1/wannagos?limit=1&after=marco", { token: HUGO })).body).toEqual({ wannagos: ["oscar"], total: 2, nextCursor: null });

        expect(await request("GET", "/dates/1/wannagos")).toEqual({ status: 200, body: { total: 2 } });
        expect((await request("GET", "/dates/1/wannagos", { token: OSCAR })).body).toEqual({ total: 2 });
    });

    it("leaves banned users out, and answers 404 if the date is not found", async () => {
        await givenHugoPost();
        await request("POST", "/dates/1/wannago", { token: MARCO });
        await ban("marco");
        expect((await request("GET", "/dates/1/wannagos", { token: HUGO })).body).toEqual({ wannagos: [], total: 0, nextCursor: null });
        expect((await request("GET", "/dates/9/wannagos")).status).toBe(404);
        await ban("hugo");
        expect((await request("GET", "/dates/1/wannagos")).status).toBe(404);
    });

    it("answers 400 if limit is not valid, and 401 if the token is invalid", async () => {
        await givenHugoPost();
        expect((await request("GET", "/dates/1/wannagos?limit=abc")).status).toBe(400);
        expect((await request("GET", "/dates/1/wannagos", { token: "bad" })).status).toBe(401);
    });
});

describe("GET /users/me/beens and /users/me/wannagos", () => {

    it("lists the dates the user has been to with its ratings, and those it wants to go to with when", async () => {
        await givenHugoPost();
        await givenPost({ ...hugoPost, title: "Second" });
        await request("POST", "/dates/2/been", { token: OSCAR });
        await request("POST", "/dates/1/been", { token: OSCAR, body: { rating: 4 } });
        await request("POST", "/dates/1/been", { token: MARCO, body: { rating: 1 } });
        await request("POST", "/dates/2/wannago", { token: OSCAR });

        const beens = await request("GET", "/users/me/beens", { token: OSCAR });
        expect(beens.status).toBe(200);
        expect(beens.body.dates.map((d: { id: number; rating: number | null }) => [d.id, d.rating])).toEqual([[1, 4], [2, null]]);
        expect(beens.body.dates[0]).toMatchObject({ post: 1, venue: { name: "Sala del Ebro" } });
        expect([beens.body.total, beens.body.nextCursor]).toEqual([2, null]);
        expect((await request("GET", "/users/me/beens?limit=1", { token: OSCAR })).body).toMatchObject({ total: 2, nextCursor: 1 });
        expect((await request("GET", "/users/me/beens?after=1", { token: OSCAR })).body.dates.map((d: { id: number }) => d.id)).toEqual([2]);

        const wannagos = (await request("GET", "/users/me/wannagos", { token: OSCAR })).body;
        expect(wannagos).toMatchObject({ dates: [{ id: 2, post: 2, markedAt: expect.stringMatching(ISO_DATE) }], total: 1, nextCursor: null });
    });

    it("hides the dates of banned artists", async () => {
        await givenHugoPost();
        await request("POST", "/dates/1/been", { token: OSCAR });
        await request("POST", "/dates/1/wannago", { token: OSCAR });
        await ban("hugo");
        expect((await request("GET", "/users/me/beens", { token: OSCAR })).body).toEqual({ dates: [], total: 0, nextCursor: null });
        expect((await request("GET", "/users/me/wannagos", { token: OSCAR })).body).toEqual({ dates: [], total: 0, nextCursor: null });
    });

    it("answers 400 if limit or after are not valid, 401 without token, 403 to banned users and 404 if not signed up", async () => {
        await givenHugoPost();
        for (const path of ["/users/me/beens", "/users/me/wannagos"]) {
            expect((await request("GET", `${path}?after=abc`, { token: OSCAR })).status, path).toBe(400);
            expect((await request("GET", path)).status, path).toBe(401);
            expect((await request("GET", path, { token: NEWCOMER })).status, path).toBe(404);
        }
        await ban("oscar");
        expect((await request("GET", "/users/me/beens", { token: OSCAR })).status).toBe(403);
    });
});
