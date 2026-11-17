// The Blocks section of API_REFERENCE.md: blocking users, and what the users in a block see of each other.
// In most tests hugo (an artist) blocks oscar (a fan), and marco (an artist) is unrelated.

import { describe, expect, it, vi } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { ISO_DATE, artist, profile, startApi } from "./utils/api.ts";
import {
    HUGO, MARCO, NEWCOMER, OSCAR, givenBlocks, givenComment, givenFollows, givenHugoPost, givenPost, givenUsers,
    hugo, hugoArtist, hugoPost, marco, oscar,
} from "./utils/sample-data.ts";
import { blockedAvatarUrl } from "../src/routes/users/helpers.ts";

vi.mock("../src/lib/supabase.ts", () => import("./utils/supabase-mock.ts"));

useTestDatabase(import.meta.url);
const request = startApi();

/** How the users that block the viewer are shown to it */
const notFound = (username: string) => ({ username, name: "User not found", avatarUrl: blockedAvatarUrl() });

/** A post of marco, with one date (id 2 after `givenHugoPost`) */
const givenMarcoPost = () => givenPost({ ...hugoPost, title: "Marco en directo", owner: "marco" });

describe("GET /users/me/blocked", () => {

    it("lists the public profiles of the users the user blocks, with the total", async () => {
        await givenUsers(oscar, hugo, marco);
        await givenBlocks(["oscar", "marco"], ["oscar", "hugo"], ["hugo", "marco"]);
        expect(await request("GET", "/users/me/blocked", { token: OSCAR })).toEqual({
            status: 200, body: { blocked: [profile(hugo), profile(marco)], total: 2, nextCursor: null },
        });
        expect((await request("GET", "/users/me/blocked?limit=1", { token: OSCAR })).body)
            .toEqual({ blocked: [profile(hugo)], total: 2, nextCursor: "hugo" });
        expect((await request("GET", "/users/me/blocked?limit=1&after=hugo", { token: OSCAR })).body)
            .toEqual({ blocked: [profile(marco)], total: 2, nextCursor: null });
    });

    it("says when the user blocked each one with includeTimestamps, and shows those that block back as not found", async () => {
        await givenUsers(oscar, hugo);
        await givenBlocks(["oscar", "hugo"], ["hugo", "oscar"]);
        expect((await request("GET", "/users/me/blocked?includeTimestamps=true", { token: OSCAR })).body)
            .toEqual({ blocked: [{ ...notFound("hugo"), blockedAt: expect.stringMatching(ISO_DATE) }], total: 1, nextCursor: null });
    });

    it("answers 401 without token, 403 to banned users and 404 if the user has not signed up", async () => {
        await givenUsers({ ...oscar, isBanned: true });
        expect((await request("GET", "/users/me/blocked")).status).toBe(401);
        expect((await request("GET", "/users/me/blocked", { token: OSCAR })).status).toBe(403);
        expect((await request("GET", "/users/me/blocked", { token: NEWCOMER })).status).toBe(404);
    });
});

describe("GET, POST and DELETE /users/:username/block", () => {

    it("blocks and unblocks a user, saying whether it is blocked", async () => {
        await givenUsers(oscar, hugo);
        expect(await request("GET", "/users/hugo/block", { token: OSCAR })).toEqual({ status: 200, body: { blocked: false } });
        expect(await request("POST", "/users/hugo/block", { token: OSCAR })).toEqual({ status: 204, body: null });
        expect((await request("GET", "/users/hugo/block", { token: OSCAR })).body).toEqual({ blocked: true });
        expect((await request("GET", "/users/oscar/block", { token: HUGO })).body).toEqual({ blocked: false });
        expect(await request("POST", "/users/hugo/block", { token: OSCAR })).toEqual({ status: 409, body: { error: `"oscar" already blocks "hugo"` } });
        expect(await request("DELETE", "/users/hugo/block", { token: OSCAR })).toEqual({ status: 204, body: null });
        expect(await request("DELETE", "/users/hugo/block", { token: OSCAR })).toEqual({ status: 409, body: { error: "You do not block this user" } });
    });

    it("removes the follows between both users", async () => {
        await givenHugoPost();
        await givenFollows(["oscar", "hugo"], ["marco", "hugo"]);
        await request("POST", "/users/oscar/block", { token: HUGO });
        expect((await request("GET", "/artists/hugo")).body.artist).toEqual(artist(hugoArtist, 1));
    });

    it("answers 400 to block oneself, 404 for missing or banned users, 401 without token and 403 to banned users", async () => {
        await givenUsers(oscar, { ...hugo, isBanned: true }, { ...marco, isBanned: true });
        expect(await request("POST", "/users/oscar/block", { token: OSCAR })).toEqual({ status: 400, body: { error: "You cannot block yourself" } });
        expect((await request("POST", "/users/nobody/block", { token: OSCAR })).status).toBe(404);
        expect((await request("POST", "/users/hugo/block", { token: OSCAR })).status).toBe(404);
        expect((await request("GET", "/users/nobody/block", { token: OSCAR })).status).toBe(404);
        expect((await request("POST", "/users/oscar/block")).status).toBe(401);
        expect((await request("GET", "/users/oscar/block", { token: MARCO })).status).toBe(403);
    });
});

describe("what the blocked user sees of the user that blocks it", () => {

    it("shows the user as not found, with every public setting off, but to admins and everyone else", async () => {
        await givenUsers(oscar, { ...hugo, settings: { showFollowing: true } }, marco);
        await givenBlocks(["hugo", "oscar"], ["hugo", "marco"]);
        const hidden = { ...notFound("hugo"), settings: { showFollowing: false, showLikedPosts: false } };
        expect(await request("GET", "/users/hugo", { token: OSCAR })).toEqual({ status: 200, body: { user: hidden } });
        expect((await request("GET", "/users/hugo")).body.user).toEqual({ ...profile(hugo), settings: { showFollowing: true } });
        expect((await request("GET", "/users?q=hugo", { token: OSCAR })).body.users).toEqual([notFound("hugo")]);
        expect((await request("GET", "/users?q=hugo")).body.users).toEqual([profile(hugo)]);
    });

    it("shows the user as not found in lists of users", async () => {
        await givenHugoPost();
        await givenFollows(["marco", "hugo"]);
        await givenBlocks(["hugo", "oscar"]);
        expect((await request("GET", "/users/marco/following", { token: OSCAR })).body.following).toEqual([notFound("hugo")]);
        expect((await request("GET", "/search?q=hugo", { token: OSCAR })).body.results).toEqual([{ type: "user", user: notFound("hugo") }]);
    });

    it("hides the artist profile, so it can't be followed", async () => {
        await givenHugoPost();
        await givenBlocks(["hugo", "oscar"]);
        expect(await request("GET", "/artists/hugo", { token: OSCAR })).toEqual({ status: 404, body: { error: "Artist not found" } });
        expect((await request("GET", "/artists", { token: OSCAR })).body).toEqual({ artists: [expect.objectContaining({ username: "marco" })], total: 1, nextCursor: null });
        expect((await request("POST", "/artists/hugo/follow", { token: OSCAR })).status).toBe(404);
        expect((await request("GET", "/artists/hugo", { token: MARCO })).status).toBe(200);
    });

    it("hides what the user follows and likes", async () => {
        const post = await givenHugoPost();
        await givenMarcoPost();
        await givenFollows(["hugo", "marco"]);
        await request("POST", `/posts/${post + 1}/like`, { token: HUGO });
        await givenBlocks(["hugo", "oscar"]);
        expect((await request("GET", "/users/hugo/following", { token: OSCAR })).body).toEqual({ following: [], total: 0, nextCursor: null });
        expect((await request("GET", "/users/hugo/liked-posts", { token: OSCAR })).body).toEqual({ posts: [], total: 0, nextCursor: null });
        expect((await request("GET", "/users/hugo/liked-posts", { token: MARCO })).body.total).toBe(1);
    });

    it("hides its posts and dates everywhere: listings, feed, search and the liked posts", async () => {
        const post = await givenHugoPost();
        await request("POST", `/posts/${post}/like`, { token: OSCAR });
        await givenBlocks(["hugo", "oscar"]);
        expect((await request("GET", "/posts", { token: OSCAR })).body).toEqual({ posts: [], total: 0, nextCursor: null });
        expect((await request("GET", "/posts?artists=hugo", { token: OSCAR })).body.total).toBe(0);
        expect((await request("GET", "/dates", { token: OSCAR })).body).toEqual({ dates: [], total: 0, nextCursor: null });
        expect((await request("GET", "/feed", { token: OSCAR })).body.posts).toEqual([]);
        expect((await request("GET", "/search?q=directo", { token: OSCAR })).body.results).toEqual([]);
        expect((await request("GET", "/users/me/liked-posts", { token: OSCAR })).body).toEqual({ posts: [], total: 0, nextCursor: null });
        expect((await request("GET", "/posts")).body.total).toBe(1);
    });

    it("answers 404 for its posts and dates, so it can't interact with them", async () => {
        const post = await givenHugoPost();
        await givenBlocks(["hugo", "oscar"]);
        for (const path of [`/posts/${post}`, `/posts/${post}/dates`, `/posts/${post}/comments`, "/dates/1", "/dates/1/wannagos"]) {
            expect((await request("GET", path, { token: OSCAR })).status, path).toBe(404);
            expect((await request("GET", path, { token: MARCO })).status, path).toBe(200);
        }
        expect(await request("POST", `/posts/${post}/like`, { token: OSCAR })).toEqual({ status: 404, body: { error: "Post not found" } });
        expect((await request("POST", `/posts/${post}/comments`, { token: OSCAR, body: { content: "Hi" } })).status).toBe(404);
        expect(await request("POST", "/dates/1/wannago", { token: OSCAR })).toEqual({ status: 404, body: { error: "Date not found" } });
        expect((await request("POST", "/dates/1/been", { token: OSCAR })).status).toBe(404);
    });

    it("hides its comments on any post, and their replies", async () => {
        await givenHugoPost();
        const post = await givenMarcoPost();
        const comment = await givenComment("hugo", post);
        await givenComment("marco", post);
        await givenBlocks(["hugo", "oscar"]);
        const comments = await request("GET", `/posts/${post}/comments`, { token: OSCAR });
        expect(comments.body.comments.map((c: { author: string }) => c.author)).toEqual(["marco"]);
        expect(comments.body.total).toBe(1);
        expect((await request("GET", `/posts/${post}/comments`)).body.total).toBe(2);
        expect((await request("GET", `/comments/${comment}`, { token: OSCAR })).status).toBe(404);
        expect((await request("GET", `/comments/${comment}/replies`, { token: OSCAR })).status).toBe(404);
        expect(await request("POST", `/posts/${post}/comments`, { token: OSCAR, body: { content: "Hi", parent: comment } }))
            .toEqual({ status: 404, body: { error: "Parent comment not found" } });
    });

    it("rejects mentioning it in a post", async () => {
        await givenHugoPost();
        await givenBlocks(["marco", "hugo"]);
        const body = { title: "Hugo y Marco", themeColor: "#000000", mentions: ["marco"], dates: [{ venue: { name: "Sala" }, startTime: "2027-01-15T21:00" }] };
        expect(await request("POST", "/posts", { token: HUGO, body })).toEqual({ status: 404, body: { error: "Mentioned artist not found" } });
    });

    it("still reports it", async () => {
        await givenUsers(oscar, hugo);
        await givenBlocks(["hugo", "oscar"], ["oscar", "hugo"]);
        expect((await request("POST", "/users/hugo/report", { token: OSCAR, body: { reason: "Spam" } })).status).toBe(201);
        expect((await request("POST", "/users/oscar/report", { token: HUGO, body: { reason: "Spam" } })).status).toBe(201);
    });
});

describe("what the user that blocks sees of the blocked user", () => {

    it("hides its posts and dates from the feed and the search only", async () => {
        const post = await givenHugoPost();
        await givenBlocks(["marco", "hugo"]);
        expect((await request("GET", "/feed", { token: MARCO })).body.posts).toEqual([]);
        expect((await request("GET", "/search?q=directo", { token: MARCO })).body.results).toEqual([]);
        expect((await request("GET", "/search?q=hugo", { token: MARCO })).body.results)
            .toEqual([{ type: "artist", user: profile(hugo) }]);
        expect((await request("GET", "/posts?artists=hugo", { token: MARCO })).body.total).toBe(1);
        expect((await request("GET", `/posts/${post}`, { token: MARCO })).status).toBe(200);
        expect((await request("GET", "/users/hugo", { token: MARCO })).body.user).toEqual({ ...profile(hugo), settings: {} });
        expect((await request("POST", `/posts/${post}/like`, { token: MARCO })).status).toBe(204);
    });
});
