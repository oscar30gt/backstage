// The Been and wanna go section of API_REFERENCE.md: the dates a user has been to, or wants to go to.

import { describe, expect, it, vi } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { startApi } from "./utils/api.ts";
import { MARCO, NEWCOMER, OSCAR, givenHugoPost } from "./utils/sample-data.ts";
import { Database } from "../src/lib/database.ts";
import { UserDAO } from "../src/tables/users.ts";

vi.mock("../src/lib/supabase.ts", () => import("./utils/supabase-mock.ts"));

useTestDatabase(import.meta.url);
const request = startApi();

const ban = (username: string) => Database.transaction(db => UserDAO.setBanned(db, username, true));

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
