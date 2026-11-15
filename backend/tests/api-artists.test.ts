// The Artists section of API_REFERENCE.md: artist profiles and the search of artists.

import { describe, expect, it, vi } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { artist, startApi } from "./utils/api.ts";
import {
    HUGO, MARCO, NEWCOMER, OSCAR, admin, givenArtists, givenUsers, hugo, hugoArtist, marco, marcoArtist, oscar,
} from "./utils/sample-data.ts";

vi.mock("../src/lib/supabase.ts", () => import("./utils/supabase-mock.ts"));

useTestDatabase(import.meta.url);
const request = startApi();

describe("GET /artists/:username", () => {

    it("returns the artist profile, the same to everyone", async () => {
        await givenUsers(admin, hugo);
        await givenArtists(hugoArtist);
        expect(await request("GET", "/artists/hugo")).toEqual({ status: 200, body: { artist: artist(hugoArtist) } });
        expect((await request("GET", "/artists/hugo", { token: OSCAR })).body).toEqual({ artist: artist(hugoArtist) });
    });

    it("answers 404 if the user is not an artist, or does not exist", async () => {
        await givenUsers(oscar);
        expect(await request("GET", "/artists/oscar")).toEqual({ status: 404, body: { error: "Artist not found" } });
        expect((await request("GET", "/artists/nobody")).status).toBe(404);
    });

    it("finds banned artists only for admins", async () => {
        await givenUsers(admin, { ...hugo, isBanned: true }, marco);
        await givenArtists(hugoArtist);
        expect((await request("GET", "/artists/hugo")).status).toBe(404);
        expect((await request("GET", "/artists/hugo", { token: MARCO })).status).toBe(404);
        expect((await request("GET", "/artists/hugo", { token: OSCAR })).body).toEqual({ artist: artist(hugoArtist) });
    });
});

describe("GET /artists/me", () => {

    it("returns the artist profile of the user", async () => {
        await givenUsers(hugo);
        await givenArtists(hugoArtist);
        expect(await request("GET", "/artists/me", { token: HUGO })).toEqual({ status: 200, body: { artist: artist(hugoArtist) } });
    });

    it("answers 401 without token, 403 to banned users and 404 if the user is not an artist or has not signed up", async () => {
        await givenUsers(oscar, { ...hugo, isBanned: true });
        await givenArtists(hugoArtist);
        expect((await request("GET", "/artists/me")).status).toBe(401);
        expect((await request("GET", "/artists/me", { token: HUGO })).status).toBe(403);
        expect(await request("GET", "/artists/me", { token: OSCAR })).toEqual({ status: 404, body: { error: "You are not an artist" } });
        expect((await request("GET", "/artists/me", { token: NEWCOMER })).status).toBe(404);
    });
});

describe("PATCH /artists/me", () => {

    it("changes only the fields sent, saving repeated genres once", async () => {
        await givenUsers(hugo);
        await givenArtists(hugoArtist);
        const res = await request("PATCH", "/artists/me", { token: HUGO, body: { biography: null, genres: ["Jazz", "Jazz", "Soul"] } });
        const updated = artist({ ...hugoArtist, biography: null, genres: ["Jazz", "Soul"] });
        expect(res).toEqual({ status: 200, body: { artist: updated } });
        expect((await request("GET", "/artists/hugo")).body).toEqual({ artist: updated });
    });

    it("answers 400 if no field is sent, or one is not valid", async () => {
        await givenUsers(hugo);
        await givenArtists(hugoArtist);
        for (const body of [{}, { biography: "" }, { city: 5 }, { genres: "Rock" }, { genres: ["Rock", " "] }]) {
            expect((await request("PATCH", "/artists/me", { token: HUGO, body })).status, JSON.stringify(body)).toBe(400);
        }
        expect((await request("GET", "/artists/hugo")).body).toEqual({ artist: artist(hugoArtist) });
    });

    it("saves the genres as sent, and answers 400 to genres not written as in the list", async () => {
        await givenUsers(hugo);
        await givenArtists(hugoArtist);
        const res = await request("PATCH", "/artists/me", { token: HUGO, body: { genres: ["Hip-Hop", "R&B"] } });
        expect(res.body.artist.genres).toEqual(["Hip-Hop", "R&B"]);
        for (const [genre, error] of [["hip-hop", "hip-hop"], [" Rap", " Rap"], ["Trap", "Trap"]]) {
            expect(await request("PATCH", "/artists/me", { token: HUGO, body: { genres: ["Rock", genre] } }), genre)
                .toEqual({ status: 400, body: { error: `Unknown genre: ${error} (in genres)` } });
        }
        expect((await request("GET", "/artists/hugo")).body.artist.genres).toEqual(["Hip-Hop", "R&B"]);
    });

    it("answers 403 to banned users and 404 if the user is not an artist", async () => {
        await givenUsers(oscar, { ...hugo, isBanned: true });
        await givenArtists(hugoArtist);
        expect((await request("PATCH", "/artists/me", { token: HUGO, body: { city: "Teruel" } })).status).toBe(403);
        expect((await request("PATCH", "/artists/me", { token: OSCAR, body: { city: "Teruel" } })).status).toBe(404);
    });
});

describe("GET /artists (search)", () => {

    const usernames = (res: { body: { artists: { username: string }[] } }) => res.body.artists.map(a => a.username);

    it("lists every artist sorted by username, with the total", async () => {
        await givenUsers(oscar, hugo, marco);
        await givenArtists(marcoArtist, hugoArtist);
        expect(await request("GET", "/artists")).toEqual({
            status: 200, body: { artists: [artist(hugoArtist), artist(marcoArtist)], total: 2, nextCursor: null },
        });
    });

    it("searches the username and the name, and the genres", async () => {
        await givenUsers(hugo, marco);
        await givenArtists(hugoArtist, { ...marcoArtist, genres: ["Pop"] });
        expect(usernames(await request("GET", "/artists?q=benavides"))).toEqual(["marco"]);
        expect(usernames(await request("GET", "/artists?genres=Rock,Pop"))).toEqual(["hugo", "marco"]);
        expect(usernames(await request("GET", "/artists?genres=Jazz,Indie"))).toEqual(["hugo"]);
        expect(usernames(await request("GET", "/artists?genres=,"))).toEqual(["hugo", "marco"]);
    });

    it("pages with limit and the cursor, keeping the total of every page", async () => {
        await givenUsers(hugo, marco);
        await givenArtists(hugoArtist, marcoArtist);
        const first = await request("GET", "/artists?limit=1");
        expect([usernames(first), first.body.total, first.body.nextCursor]).toEqual([["hugo"], 2, "hugo"]);
        const second = await request("GET", "/artists?limit=1&after=hugo");
        expect([usernames(second), second.body.total, second.body.nextCursor]).toEqual([["marco"], 2, null]);
    });

    it("lists banned artists only to admins", async () => {
        await givenUsers(admin, { ...hugo, isBanned: true }, marco);
        await givenArtists(hugoArtist, marcoArtist);
        expect((await request("GET", "/artists")).body).toEqual({ artists: [artist(marcoArtist)], total: 1, nextCursor: null });
        expect(usernames(await request("GET", "/artists?banned=true"))).toEqual([]);
        expect(usernames(await request("GET", "/artists", { token: OSCAR }))).toEqual(["hugo", "marco"]);
        expect(usernames(await request("GET", "/artists?banned=true", { token: OSCAR }))).toEqual(["hugo"]);
    });

    it("answers 400 if limit or banned are not valid, or a parameter is repeated", async () => {
        for (const query of ["limit=abc", "banned=yes", "genres=a&genres=b"]) {
            expect((await request("GET", `/artists?${query}`)).status, query).toBe(400);
        }
    });

    it("answers 400 to genres that are not of the app", async () => {
        expect(await request("GET", "/artists?genres=Rock,rock")).toEqual({ status: 400, body: { error: "Unknown genre: rock (in genres)" } });
        expect((await request("GET", "/artists?genres=Rock,%20Pop")).body).toEqual({ error: "Unknown genre:  Pop (in genres)" });
    });
});
