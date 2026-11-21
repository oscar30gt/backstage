// The Artist requests section of API_REFERENCE.md: users ask for an artist profile, and admins accept or reject it.

import { describe, expect, it, vi } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { startApi } from "./utils/api.ts";
import { HUGO, NEWCOMER, OSCAR, admin, givenArtists, givenUsers, hugo, hugoArtist, readUser } from "./utils/sample-data.ts";
import { Database } from "../src/persistence/database.ts";
import { ArtistDAO } from "../src/persistence/tables/artists.ts";
import type { UserVO } from "../src/persistence/tables/users.ts";

vi.mock("../src/lib/supabase.ts", () => import("./utils/supabase-mock.ts"));

useTestDatabase(import.meta.url);
const request = startApi();

const date = new Date("2026-10-30T08:00:00.000Z");

/** hugo, without artist profile, in each state of the request */
const none: UserVO = hugo;
const pending: UserVO = { ...hugo, artistRequestDate: date, artistRequestPending: true };
const rejected: UserVO = { ...hugo, artistRequestDate: date, artistRequestPending: false };

/** The request of a user as the API returns it, with the date as JSON */
const asJson = ({ artistRequestDate, artistRequestPending }: UserVO) => ({
    creationDate: artistRequestDate?.toISOString() ?? null,
    status: artistRequestDate === null ? null : artistRequestPending ? "pending" : "rejected",
});

/** The request stored for hugo */
const stored = async () => {
    const user = await readUser("hugo");
    return { artistRequestDate: user!.artistRequestDate, artistRequestPending: user!.artistRequestPending };
};

const artistOf = (username: string) => Database.transaction(t => ArtistDAO.findByUsername(t, username, true));

describe.each(["GET", "POST", "DELETE"])("%s /users/me/artist-request", method => {

    it("answers 401 without token or with an invalid one", async () => {
        expect((await request(method, "/users/me/artist-request")).status).toBe(401);
        expect((await request(method, "/users/me/artist-request", { token: "invalid" })).status).toBe(401);
    });

    it("answers 403 to banned users", async () => {
        await givenUsers({ ...pending, isBanned: true });
        expect((await request(method, "/users/me/artist-request", { token: HUGO })).status).toBe(403);
    });

    it("answers 404 if the account has not signed up", async () => {
        expect((await request(method, "/users/me/artist-request", { token: NEWCOMER })).status).toBe(404);
    });
});

describe("GET /users/me/artist-request", () => {

    it.each([["none", none], ["pending", pending], ["rejected", rejected]])("returns a request in state %s", async (_, user) => {
        await givenUsers(user);
        expect(await request("GET", "/users/me/artist-request", { token: HUGO })).toEqual({ status: 200, body: { artistRequest: asJson(user) } });
    });

    it("returns it as accepted once the user is an artist", async () => {
        await givenUsers(none);
        await givenArtists(hugoArtist);
        expect(await request("GET", "/users/me/artist-request", { token: HUGO })).toEqual({ status: 200, body: { artistRequest: { creationDate: null, status: "accepted" } } });
    });
});

describe("POST /users/me/artist-request", () => {

    it("makes a pending request, dated now", async () => {
        await givenUsers(none);
        const before = Date.now();
        const res = await request("POST", "/users/me/artist-request", { token: HUGO });

        expect(res).toEqual({ status: 204, body: null });
        const { artistRequestDate, artistRequestPending } = await stored();
        expect(artistRequestPending).toBe(true);
        expect(artistRequestDate!.getTime()).toBeGreaterThanOrEqual(before);
        expect(artistRequestDate!.getTime()).toBeLessThanOrEqual(Date.now());
    });

    it.each([["pending", pending], ["rejected", rejected]])("answers 409 if the user already has a %s request", async (_, user) => {
        await givenUsers(user);
        expect((await request("POST", "/users/me/artist-request", { token: HUGO })).status).toBe(409);
        expect(await stored()).toEqual({ artistRequestDate: date, artistRequestPending: user.artistRequestPending });
    });

    it("answers 409 if the user is already an artist", async () => {
        await givenUsers(none);
        await givenArtists(hugoArtist);
        expect((await request("POST", "/users/me/artist-request", { token: HUGO })).status).toBe(409);
        expect(await stored()).toEqual({ artistRequestDate: null, artistRequestPending: false });
    });
});

describe("DELETE /users/me/artist-request", () => {

    it.each([["pending", pending], ["rejected", rejected]])("deletes a %s request", async (_, user) => {
        await givenUsers(user);
        expect(await request("DELETE", "/users/me/artist-request", { token: HUGO })).toEqual({ status: 204, body: null });
        expect(await stored()).toEqual({ artistRequestDate: null, artistRequestPending: false });
    });

    it("lets the user ask again after deleting a rejected request", async () => {
        await givenUsers(rejected);
        await request("DELETE", "/users/me/artist-request", { token: HUGO });
        expect((await request("POST", "/users/me/artist-request", { token: HUGO })).status).toBe(204);
    });

    it("answers 409 if the user has no request", async () => {
        await givenUsers(none);
        expect((await request("DELETE", "/users/me/artist-request", { token: HUGO })).status).toBe(409);
    });
});

describe.each([
    ["GET", ""], ["POST", "/accept"], ["POST", "/reject"],
])("%s /users/:username/artist-request%s", (method, action) => {

    it("answers 401 without token or with an invalid one", async () => {
        await givenUsers(admin, pending);
        expect((await request(method, `/users/hugo/artist-request${action}`)).status).toBe(401);
        expect((await request(method, `/users/hugo/artist-request${action}`, { token: "invalid" })).status).toBe(401);
    });

    it("answers 403 to users that are not admins, and to banned admins", async () => {
        await givenUsers({ ...admin, isBanned: true }, pending);
        expect((await request(method, `/users/hugo/artist-request${action}`, { token: HUGO })).status).toBe(403);
        expect((await request(method, `/users/hugo/artist-request${action}`, { token: OSCAR })).status).toBe(403);
        expect(await stored()).toEqual({ artistRequestDate: date, artistRequestPending: true });
    });

    it("answers 404 if there is no such user", async () => {
        await givenUsers(admin);
        expect((await request(method, `/users/nobody/artist-request${action}`, { token: OSCAR })).status).toBe(404);
    });
});

describe("GET /users/:username/artist-request", () => {

    it.each([["none", none], ["pending", pending], ["rejected", rejected]])("returns a request in state %s", async (_, user) => {
        await givenUsers(admin, user);
        expect(await request("GET", "/users/hugo/artist-request", { token: OSCAR })).toEqual({ status: 200, body: { artistRequest: asJson(user) } });
    });

    it("returns it as accepted once the user is an artist", async () => {
        await givenUsers(admin, none);
        await givenArtists(hugoArtist);
        expect(await request("GET", "/users/hugo/artist-request", { token: OSCAR })).toEqual({ status: 200, body: { artistRequest: { creationDate: null, status: "accepted" } } });
    });
});

describe("POST /users/:username/artist-request/accept", () => {

    it("clears the request and creates an empty artist profile", async () => {
        await givenUsers(admin, pending);
        const artist = { username: "hugo", biography: null, city: null, followers: 0 };

        expect(await request("POST", "/users/hugo/artist-request/accept", { token: OSCAR })).toEqual({ status: 201, body: { artist } });
        expect(await stored()).toEqual({ artistRequestDate: null, artistRequestPending: false });
        expect(await artistOf("hugo")).toEqual(artist);
    });

    it.each([["none", none], ["rejected", rejected]])("answers 409 if the request is %s", async (_, user) => {
        await givenUsers(admin, user);
        expect((await request("POST", "/users/hugo/artist-request/accept", { token: OSCAR })).status).toBe(409);
        expect(await artistOf("hugo")).toBeNull();
    });

    it("answers 409 if the user is already an artist, keeping the request", async () => {
        await givenUsers(admin, pending);
        await givenArtists(hugoArtist);
        expect((await request("POST", "/users/hugo/artist-request/accept", { token: OSCAR })).status).toBe(409);
        expect(await stored()).toEqual({ artistRequestDate: date, artistRequestPending: true });
        expect(await artistOf("hugo")).toEqual({ ...hugoArtist, followers: 0 });
    });
});

describe("POST /users/:username/artist-request/reject", () => {

    it("rejects the request, keeping its date", async () => {
        await givenUsers(admin, pending);
        expect(await request("POST", "/users/hugo/artist-request/reject", { token: OSCAR })).toEqual({ status: 204, body: null });
        expect(await stored()).toEqual({ artistRequestDate: date, artistRequestPending: false });
        expect(await artistOf("hugo")).toBeNull();
    });

    it.each([["none", none], ["rejected", rejected]])("answers 409 if the request is %s", async (_, user) => {
        await givenUsers(admin, user);
        expect((await request("POST", "/users/hugo/artist-request/reject", { token: OSCAR })).status).toBe(409);
    });
});
