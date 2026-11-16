// The Follows section of API_REFERENCE.md: the artists a user follows, and the followers of an artist.

import { describe, expect, it, vi } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { ISO_DATE, artist, profile, startApi } from "./utils/api.ts";
import {
    HUGO, MARCO, NEWCOMER, OSCAR, admin, givenArtists, givenFollows, givenUsers, hugo, hugoArtist, marco, marcoArtist, oscar,
} from "./utils/sample-data.ts";

vi.mock("../src/lib/supabase.ts", () => import("./utils/supabase-mock.ts"));

useTestDatabase(import.meta.url);
const request = startApi();

describe("GET /users/me/following", () => {

    it("lists the public profiles of the artists the user follows, with the total", async () => {
        await givenUsers(oscar, hugo, marco);
        await givenArtists(hugoArtist, marcoArtist);
        await givenFollows(["oscar", "marco"], ["oscar", "hugo"], ["hugo", "marco"]);
        expect(await request("GET", "/users/me/following", { token: OSCAR })).toEqual({
            status: 200, body: { following: [profile(hugo), profile(marco)], total: 2, nextCursor: null },
        });
        const first = await request("GET", "/users/me/following?limit=1", { token: OSCAR });
        expect(first.body).toEqual({ following: [profile(hugo)], total: 2, nextCursor: "hugo" });
        const second = await request("GET", "/users/me/following?limit=1&after=hugo", { token: OSCAR });
        expect(second.body).toEqual({ following: [profile(marco)], total: 2, nextCursor: null });
    });

    it("says when the user followed each artist with includeTimestamps", async () => {
        await givenUsers(oscar, hugo);
        await givenArtists(hugoArtist);
        await givenFollows(["oscar", "hugo"]);
        expect((await request("GET", "/users/me/following?includeTimestamps=true", { token: OSCAR })).body)
            .toEqual({ following: [{ ...profile(hugo), followedAt: expect.stringMatching(ISO_DATE) }], total: 1, nextCursor: null });
        expect((await request("GET", "/users/me/following?includeTimestamps=1", { token: OSCAR })).status).toBe(400);
    });

    it("hides banned artists", async () => {
        await givenUsers(oscar, { ...hugo, isBanned: true }, marco);
        await givenArtists(hugoArtist, marcoArtist);
        await givenFollows(["oscar", "hugo"], ["oscar", "marco"]);
        expect((await request("GET", "/users/me/following", { token: OSCAR })).body).toEqual({ following: [profile(marco)], total: 1, nextCursor: null });
    });

    it("answers 401 without token, 403 to banned users and 404 if the user has not signed up", async () => {
        await givenUsers({ ...oscar, isBanned: true });
        expect((await request("GET", "/users/me/following")).status).toBe(401);
        expect((await request("GET", "/users/me/following", { token: OSCAR })).status).toBe(403);
        expect((await request("GET", "/users/me/following", { token: NEWCOMER })).status).toBe(404);
    });
});

describe("GET /users/:username/following", () => {

    it("lists the public profiles of the artists the user follows to anyone, with the total", async () => {
        await givenUsers(oscar, hugo, marco);
        await givenArtists(hugoArtist, marcoArtist);
        await givenFollows(["oscar", "marco"], ["oscar", "hugo"], ["hugo", "marco"]);
        expect(await request("GET", "/users/oscar/following")).toEqual({
            status: 200, body: { following: [profile(hugo), profile(marco)], total: 2, nextCursor: null },
        });
        expect((await request("GET", "/users/oscar/following", { token: HUGO })).body)
            .toEqual((await request("GET", "/users/me/following", { token: OSCAR })).body);
        const first = await request("GET", "/users/oscar/following?limit=1");
        expect(first.body).toEqual({ following: [profile(hugo)], total: 2, nextCursor: "hugo" });
        const second = await request("GET", "/users/oscar/following?limit=1&after=hugo");
        expect(second.body).toEqual({ following: [profile(marco)], total: 2, nextCursor: null });
        expect((await request("GET", "/users/marco/following")).body).toEqual({ following: [], total: 0, nextCursor: null });
    });

    it("says when the user followed each artist with includeTimestamps", async () => {
        await givenUsers(oscar, hugo);
        await givenArtists(hugoArtist);
        await givenFollows(["oscar", "hugo"]);
        expect((await request("GET", "/users/oscar/following?includeTimestamps=true")).body)
            .toEqual({ following: [{ ...profile(hugo), followedAt: expect.stringMatching(ISO_DATE) }], total: 1, nextCursor: null });
    });

    it("hides banned artists", async () => {
        await givenUsers(oscar, { ...hugo, isBanned: true }, marco);
        await givenArtists(hugoArtist, marcoArtist);
        await givenFollows(["oscar", "hugo"], ["oscar", "marco"]);
        expect((await request("GET", "/users/oscar/following")).body).toEqual({ following: [profile(marco)], total: 1, nextCursor: null });
    });

    it("answers 404 if there is no such user, or it is banned unless the user making the request is an admin", async () => {
        await givenUsers({ ...oscar, isBanned: true }, hugo, { ...admin, username: "boss", authId: NEWCOMER });
        await givenArtists(hugoArtist);
        await givenFollows(["oscar", "hugo"]);
        expect(await request("GET", "/users/nobody/following")).toEqual({ status: 404, body: { error: "User not found" } });
        expect((await request("GET", "/users/oscar/following", { token: HUGO })).status).toBe(404);
        expect((await request("GET", "/users/oscar/following", { token: NEWCOMER })).body).toEqual({ following: [profile(hugo)], total: 1, nextCursor: null });
    });

    it("answers 400 if limit is not valid, and 401 if the token is invalid", async () => {
        await givenUsers(oscar);
        expect((await request("GET", "/users/oscar/following?limit=abc")).status).toBe(400);
        expect((await request("GET", "/users/oscar/following", { token: "bad" })).status).toBe(401);
    });
});

describe("GET, POST and DELETE /artists/:username/follow", () => {

    it("follows and unfollows the artist, and says whether the user follows it", async () => {
        await givenUsers(oscar, hugo);
        await givenArtists(hugoArtist);
        expect(await request("GET", "/artists/hugo/follow", { token: OSCAR })).toEqual({ status: 200, body: { following: false } });
        expect(await request("POST", "/artists/hugo/follow", { token: OSCAR })).toEqual({ status: 204, body: null });
        expect((await request("GET", "/artists/hugo/follow", { token: OSCAR })).body).toEqual({ following: true });
        expect((await request("GET", "/users/me/following", { token: OSCAR })).body.following).toEqual([profile(hugo)]);
        expect(await request("DELETE", "/artists/hugo/follow", { token: OSCAR })).toEqual({ status: 204, body: null });
        expect((await request("GET", "/artists/hugo/follow", { token: OSCAR })).body).toEqual({ following: false });
    });

    it("answers 400 to follow oneself", async () => {
        await givenUsers(hugo);
        await givenArtists(hugoArtist);
        expect(await request("POST", "/artists/hugo/follow", { token: HUGO }))
            .toEqual({ status: 400, body: { error: "You cannot follow yourself" } });
    });

    it("answers 409 to follow twice, or to unfollow an artist not followed", async () => {
        await givenUsers(oscar, hugo);
        await givenArtists(hugoArtist);
        await givenFollows(["oscar", "hugo"]);
        expect((await request("POST", "/artists/hugo/follow", { token: OSCAR })).status).toBe(409);
        await request("DELETE", "/artists/hugo/follow", { token: OSCAR });
        expect(await request("DELETE", "/artists/hugo/follow", { token: OSCAR }))
            .toEqual({ status: 409, body: { error: "You do not follow this artist" } });
    });

    it("answers 401 without token, 403 to banned users and 404 if the user has not signed up or the artist is not found", async () => {
        await givenUsers({ ...oscar, isBanned: true }, { ...hugo, isBanned: true }, marco);
        await givenArtists(hugoArtist, marcoArtist);
        for (const method of ["GET", "POST", "DELETE"]) {
            expect((await request(method, "/artists/marco/follow")).status, method).toBe(401);
            expect((await request(method, "/artists/marco/follow", { token: NEWCOMER })).status, method).toBe(404);
            for (const username of ["nobody", "oscar", "hugo"]) {
                expect(await request(method, `/artists/${username}/follow`, { token: MARCO }), `${method} ${username}`)
                    .toEqual({ status: 404, body: { error: "Artist not found" } });
            }
        }
        expect((await request("POST", "/artists/marco/follow", { token: OSCAR })).status).toBe(403);
    });
});

describe("GET /artists/me/followers", () => {

    it("counts the followers in the artist profile, without the banned ones", async () => {
        await givenUsers(oscar, hugo, { ...marco, isBanned: true });
        await givenArtists(hugoArtist);
        await givenFollows(["oscar", "hugo"], ["marco", "hugo"]);
        expect((await request("GET", "/artists/hugo")).body).toEqual({ artist: artist(hugoArtist, 1) });
    });

    it("lists the followers to the artist, with the total", async () => {
        await givenUsers(oscar, hugo, marco);
        await givenArtists(hugoArtist, marcoArtist);
        await givenFollows(["oscar", "hugo"], ["marco", "hugo"]);
        expect(await request("GET", "/artists/me/followers", { token: HUGO })).toEqual({
            status: 200, body: { followers: [profile(marco), profile(oscar)], total: 2, nextCursor: null },
        });
        expect((await request("GET", "/artists/me/followers?limit=1", { token: HUGO })).body)
            .toEqual({ followers: [profile(marco)], total: 2, nextCursor: "marco" });
        expect((await request("GET", "/artists/me/followers?limit=1&after=marco", { token: HUGO })).body)
            .toEqual({ followers: [profile(oscar)], total: 2, nextCursor: null });
    });

    it("says when each follower followed the artist with includeTimestamps", async () => {
        await givenUsers(oscar, hugo);
        await givenArtists(hugoArtist);
        await givenFollows(["oscar", "hugo"]);
        expect((await request("GET", "/artists/me/followers?includeTimestamps=true", { token: HUGO })).body)
            .toEqual({ followers: [{ ...profile(oscar), followedAt: expect.stringMatching(ISO_DATE) }], total: 1, nextCursor: null });
        expect((await request("GET", "/artists/me/followers?includeTimestamps=false", { token: HUGO })).body.followers)
            .toEqual([profile(oscar)]);
        expect(await request("GET", "/artists/me/followers?includeTimestamps=yes", { token: HUGO }))
            .toEqual({ status: 400, body: { error: "includeTimestamps must be true or false" } });
    });

    it("hides banned followers", async () => {
        await givenUsers({ ...oscar, isBanned: true }, hugo, marco);
        await givenArtists(hugoArtist);
        await givenFollows(["oscar", "hugo"], ["marco", "hugo"]);
        expect((await request("GET", "/artists/me/followers", { token: HUGO })).body)
            .toEqual({ followers: [profile(marco)], total: 1, nextCursor: null });
    });

    it("answers 401 without token, 403 to banned users and 404 if the user has not signed up or is not an artist", async () => {
        await givenUsers({ ...hugo, isBanned: true }, marco);
        await givenArtists(hugoArtist);
        expect((await request("GET", "/artists/me/followers")).status).toBe(401);
        expect((await request("GET", "/artists/me/followers", { token: HUGO })).status).toBe(403);
        expect((await request("GET", "/artists/me/followers", { token: NEWCOMER })).status).toBe(404);
        expect(await request("GET", "/artists/me/followers", { token: MARCO })).toEqual({ status: 404, body: { error: "You are not an artist" } });
    });

    it("no longer lists the followers of other artists", async () => {
        await givenUsers(oscar, hugo);
        await givenArtists(hugoArtist);
        await givenFollows(["oscar", "hugo"]);
        expect((await request("GET", "/artists/hugo/followers", { token: HUGO })).status).toBe(404);
    });
});
