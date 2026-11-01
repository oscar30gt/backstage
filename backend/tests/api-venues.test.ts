// The Venues section of API_REFERENCE.md: the search, creation and deletion of venues.

import { describe, expect, it, vi } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { startApi } from "./utils/api.ts";
import { NEWCOMER, OSCAR, admin, alto, ebro, givenUsers, givenVenues, oscar } from "./utils/sample-data.ts";
import type { VenueVO } from "../src/tables/venues.ts";

vi.mock("../src/lib/supabase.ts", () => import("./utils/supabase-mock.ts"));

useTestDatabase(import.meta.url);
const request = startApi();

/** What the API should answer about a venue */
const venue = ({ id, name, coordinates }: VenueVO) => ({ id, name, location: { lat: coordinates.latitude, lng: coordinates.longitude } });

describe("GET /venues", () => {

    const ids = (res: { body: { venues: { id: number }[] } }) => res.body.venues.map(v => v.id);

    it("lists every venue sorted by name, with the total", async () => {
        await givenVenues(ebro, alto);
        expect(await request("GET", "/venues")).toEqual({
            status: 200, body: { venues: [venue(alto), venue(ebro)], total: 2, nextCursor: null },
        });
    });

    it("pages with limit and the cursor, keeping the total of every page", async () => {
        await givenVenues(ebro, alto);
        const first = await request("GET", "/venues?limit=1");
        expect([ids(first), first.body.total, first.body.nextCursor]).toEqual([[2], 2, 2]);
        const second = await request("GET", "/venues?limit=1&after=2");
        expect([ids(second), second.body.total, second.body.nextCursor]).toEqual([[1], 2, null]);
    });

    it("lists only the venues within max_distance meters of location", async () => {
        await givenVenues(ebro, alto);
        const res = await request("GET", "/venues?location=41.6488,-0.8891&max_distance=50000");
        expect([ids(res), res.body.total]).toEqual([[1], 1]);
        expect(ids(await request("GET", "/venues?location=41.6488,%20-0.8891&max_distance=100000"))).toEqual([2, 1]);
    });

    it("answers 400 if a parameter is not valid, location and max_distance are not sent together, or one is repeated", async () => {
        for (const query of [
            "limit=abc", "after=abc", "after=0", "location=41,0", "max_distance=10", "location=91,0&max_distance=10",
            "location=41&max_distance=10", "location=41,0,1&max_distance=10", "location=41,0&max_distance=-1",
            "location=41,0&max_distance=far", "after=1&after=2",
        ]) {
            expect((await request("GET", `/venues?${query}`)).status, query).toBe(400);
        }
    });
});

describe("POST /venues", () => {

    const body = { id: 7, name: "Sala del Ebro", location: { lat: 41.6488, lng: -0.8891 } };

    it("creates the venue with the given id, and returns it", async () => {
        await givenUsers(oscar);
        expect(await request("POST", "/venues", { token: OSCAR, body })).toEqual({ status: 201, body: { venue: body } });
        expect((await request("GET", "/venues/7")).body).toEqual({ venue: body });
    });

    it("answers 400 if a field is missing or not valid", async () => {
        await givenUsers(oscar);
        for (const changes of [
            { id: undefined }, { id: 0 }, { id: 1.5 }, { id: "7" }, { name: " " }, { location: undefined },
            { location: { lat: 91, lng: 0 } }, { location: { lat: 0, lng: -181 } }, { location: { lat: "0", lng: 0 } },
        ]) {
            const res = await request("POST", "/venues", { token: OSCAR, body: { ...body, ...changes } });
            expect(res.status, JSON.stringify(changes)).toBe(400);
        }
    });

    it("answers 401 without token, 403 to banned users and 404 if the user has not signed up", async () => {
        await givenUsers({ ...oscar, isBanned: true });
        expect((await request("POST", "/venues", { body })).status).toBe(401);
        expect((await request("POST", "/venues", { token: OSCAR, body })).status).toBe(403);
        expect((await request("POST", "/venues", { token: NEWCOMER, body })).status).toBe(404);
    });

    it("answers 409 if there is already a venue with the id", async () => {
        await givenUsers(oscar);
        await givenVenues({ ...ebro, id: 7 });
        expect((await request("POST", "/venues", { token: OSCAR, body })).status).toBe(409);
    });
});

describe("GET /venues/:id", () => {

    it("returns the venue", async () => {
        await givenVenues(ebro);
        expect(await request("GET", "/venues/1")).toEqual({ status: 200, body: { venue: venue(ebro) } });
    });

    it("answers 404 if there is no such venue, or the id is not valid", async () => {
        for (const id of ["2", "abc", "0", "-1"]) {
            expect(await request("GET", `/venues/${id}`), id).toEqual({ status: 404, body: { error: "Venue not found" } });
        }
    });
});

describe("DELETE /venues/:id", () => {

    it("deletes the venue", async () => {
        await givenUsers(admin);
        await givenVenues(ebro);
        expect(await request("DELETE", "/venues/1", { token: OSCAR })).toEqual({ status: 204, body: null });
        expect((await request("GET", "/venues/1")).status).toBe(404);
    });

    it("answers 401 without token, 403 to non-admins and 404 if there is no such venue", async () => {
        await givenUsers(oscar);
        await givenVenues(ebro);
        expect((await request("DELETE", "/venues/1")).status).toBe(401);
        expect((await request("DELETE", "/venues/1", { token: OSCAR })).status).toBe(403);
        await givenUsers({ ...admin, username: "boss", authId: NEWCOMER });
        expect((await request("DELETE", "/venues/2", { token: NEWCOMER })).status).toBe(404);
    });
});
