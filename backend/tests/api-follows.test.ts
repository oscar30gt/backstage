// The Follows section of API_REFERENCE.md: the artists a user follows, and the followers of an artist.

import { describe, expect, it, vi } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { profile, startApi } from "./utils/api.ts";
import {
    HUGO, MARCO, NEWCOMER, OSCAR, admin, givenArtists, givenFollows, givenUsers, hugo, hugoArtist, marco, marcoArtist, oscar,
} from "./utils/sample-data.ts";

vi.mock("../src/lib/supabase.ts", () => import("./utils/supabase-mock.ts"));

useTestDatabase(import.meta.url);
const request = startApi();

describe("GET /users/me/following", () => {

    it("lists the artists the user follows, with the total", async () => {
        await givenUsers(oscar, hugo, marco);
        await givenArtists(hugoArtist, marcoArtist);
        await givenFollows(["oscar", "marco"], ["oscar", "hugo"], ["hugo", "marco"]);
        expect(await request("GET", "/users/me/following", { token: OSCAR })).toEqual({
            status: 200, body: { following: [hugoArtist, marcoArtist], total: 2, nextCursor: null },
        });
        const first = await request("GET", "/users/me/following?limit=1", { token: OSCAR });
        expect(first.body).toEqual({ following: [hugoArtist], total: 2, nextCursor: "hugo" });
    });

    it("hides banned artists", async () => {
        await givenUsers(oscar, { ...hugo, banned: true }, marco);
        await givenArtists(hugoArtist, marcoArtist);
        await givenFollows(["oscar", "hugo"], ["oscar", "marco"]);
        expect((await request("GET", "/users/me/following", { token: OSCAR })).body).toEqual({ following: [marcoArtist], total: 1, nextCursor: null });
    });

    it("answers 401 without token, 403 to banned users and 404 if the user has not signed up", async () => {
        await givenUsers({ ...oscar, banned: true });
        expect((await request("GET", "/users/me/following")).status).toBe(401);
        expect((await request("GET", "/users/me/following", { token: OSCAR })).status).toBe(403);
        expect((await request("GET", "/users/me/following", { token: NEWCOMER })).status).toBe(404);
    });
});

describe("POST /users/me/following", () => {

    it("follows the artist, and returns it", async () => {
        await givenUsers(oscar, hugo);
        await givenArtists(hugoArtist);
        expect(await request("POST", "/users/me/following", { token: OSCAR, body: { username: "hugo" } }))
            .toEqual({ status: 201, body: { artist: hugoArtist } });
        expect((await request("GET", "/users/me/following", { token: OSCAR })).body.following).toEqual([hugoArtist]);
    });

    it("answers 400 without username, or to follow oneself", async () => {
        await givenUsers(hugo);
        await givenArtists(hugoArtist);
        expect((await request("POST", "/users/me/following", { token: HUGO, body: {} })).status).toBe(400);
        expect(await request("POST", "/users/me/following", { token: HUGO, body: { username: "hugo" } }))
            .toEqual({ status: 400, body: { error: "You cannot follow yourself" } });
    });

    it("answers 404 if the artist does not exist, is not an artist or is banned", async () => {
        await givenUsers(oscar, { ...hugo, banned: true }, marco);
        await givenArtists(hugoArtist);
        for (const username of ["nobody", "marco", "hugo"]) {
            expect((await request("POST", "/users/me/following", { token: OSCAR, body: { username } })).status, username).toBe(404);
        }
    });

    it("answers 409 if the user already follows the artist", async () => {
        await givenUsers(oscar, hugo);
        await givenArtists(hugoArtist);
        await givenFollows(["oscar", "hugo"]);
        expect((await request("POST", "/users/me/following", { token: OSCAR, body: { username: "hugo" } })).status).toBe(409);
    });

    it("answers 403 to banned users", async () => {
        await givenUsers({ ...oscar, banned: true }, hugo);
        await givenArtists(hugoArtist);
        expect((await request("POST", "/users/me/following", { token: OSCAR, body: { username: "hugo" } })).status).toBe(403);
    });
});

describe("DELETE /users/me/following", () => {

    it("unfollows the artist", async () => {
        await givenUsers(oscar, hugo);
        await givenArtists(hugoArtist);
        await givenFollows(["oscar", "hugo"]);
        expect(await request("DELETE", "/users/me/following", { token: OSCAR, body: { username: "hugo" } })).toEqual({ status: 204, body: null });
        expect((await request("GET", "/users/me/following", { token: OSCAR })).body.total).toBe(0);
    });

    it("answers 400 without username and 404 if the user is not following the artist", async () => {
        await givenUsers(oscar, hugo);
        await givenArtists(hugoArtist);
        expect((await request("DELETE", "/users/me/following", { token: OSCAR })).status).toBe(400);
        expect(await request("DELETE", "/users/me/following", { token: OSCAR, body: { username: "hugo" } }))
            .toEqual({ status: 404, body: { error: "You are not following this artist" } });
    });
});

describe("GET /artists/:username/followers", () => {

    it("lists the followers to the artist, with the total", async () => {
        await givenUsers(oscar, hugo, marco);
        await givenArtists(hugoArtist, marcoArtist);
        await givenFollows(["oscar", "hugo"], ["marco", "hugo"]);
        expect(await request("GET", "/artists/hugo/followers", { token: HUGO })).toEqual({
            status: 200, body: { followers: [profile(marco), profile(oscar)], total: 2, nextCursor: null },
        });
        expect((await request("GET", "/artists/hugo/followers?limit=1", { token: HUGO })).body)
            .toEqual({ followers: [profile(marco)], total: 2, nextCursor: "marco" });
    });

    it("gives only the total to everyone else, admins included", async () => {
        await givenUsers(admin, hugo, marco);
        await givenArtists(hugoArtist, marcoArtist);
        await givenFollows(["oscar", "hugo"], ["marco", "hugo"]);
        expect(await request("GET", "/artists/hugo/followers")).toEqual({ status: 200, body: { total: 2 } });
        expect((await request("GET", "/artists/hugo/followers", { token: MARCO })).body).toEqual({ total: 2 });
        expect((await request("GET", "/artists/hugo/followers", { token: OSCAR })).body).toEqual({ total: 2 });
    });

    it("hides banned followers, even to the artist", async () => {
        await givenUsers({ ...oscar, banned: true }, hugo, marco);
        await givenArtists(hugoArtist);
        await givenFollows(["oscar", "hugo"], ["marco", "hugo"]);
        expect((await request("GET", "/artists/hugo/followers", { token: HUGO })).body)
            .toEqual({ followers: [profile(marco)], total: 1, nextCursor: null });
    });

    it("answers 404 if the user is not an artist, or the artist is banned and the viewer is not an admin", async () => {
        await givenUsers(admin, { ...hugo, banned: true }, marco);
        await givenArtists(hugoArtist);
        expect((await request("GET", "/artists/marco/followers")).status).toBe(404);
        expect((await request("GET", "/artists/hugo/followers")).status).toBe(404);
        expect((await request("GET", "/artists/hugo/followers", { token: OSCAR })).body).toEqual({ total: 0 });
    });
});
