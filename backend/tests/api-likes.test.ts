// The Likes section of API_REFERENCE.md: liking posts, who likes them, and the posts a user likes.

import { describe, expect, it, vi } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { ISO_DATE, profile, startApi } from "./utils/api.ts";
import { HUGO, MARCO, NEWCOMER, OSCAR, givenHugoPost, givenPost, givenUsers, admin, hugoPost, marco, oscar } from "./utils/sample-data.ts";
import { Database } from "../src/persistence/database.ts";
import { UserDAO } from "../src/persistence/tables/users.ts";

vi.mock("../src/lib/supabase.ts", () => import("./utils/supabase-mock.ts"));

useTestDatabase(import.meta.url);
const request = startApi();

const ban = (username: string) => Database.transaction(t => UserDAO.setBanned(t, username, true));

describe("GET, POST and DELETE /posts/:id/like", () => {

    it("likes and unlikes a post, and says whether the user likes it", async () => {
        const post = await givenHugoPost();
        expect(await request("GET", `/posts/${post}/like`, { token: OSCAR })).toEqual({ status: 200, body: { liked: false } });
        expect(await request("POST", `/posts/${post}/like`, { token: OSCAR })).toEqual({ status: 204, body: null });
        expect((await request("GET", `/posts/${post}/like`, { token: OSCAR })).body).toEqual({ liked: true });
        expect(await request("DELETE", `/posts/${post}/like`, { token: OSCAR })).toEqual({ status: 204, body: null });
        expect((await request("GET", `/posts/${post}/like`, { token: OSCAR })).body).toEqual({ liked: false });
    });

    it("answers 409 to like twice, or to unlike a post not liked", async () => {
        const post = await givenHugoPost();
        await request("POST", `/posts/${post}/like`, { token: OSCAR });
        expect((await request("POST", `/posts/${post}/like`, { token: OSCAR })).status).toBe(409);
        expect(await request("DELETE", `/posts/${post}/like`, { token: MARCO })).toEqual({ status: 409, body: { error: "You do not like this post" } });
    });

    it("answers 401 without token, 403 to banned users and 404 if the user has not signed up or there is no such post", async () => {
        const post = await givenHugoPost();
        for (const method of ["GET", "POST", "DELETE"]) {
            expect((await request(method, `/posts/${post}/like`)).status, method).toBe(401);
            expect((await request(method, `/posts/${post}/like`, { token: NEWCOMER })).status, method).toBe(404);
            expect(await request(method, "/posts/9/like", { token: OSCAR }), method).toEqual({ status: 404, body: { error: "Post not found" } });
        }
        await ban("oscar");
        expect((await request("POST", `/posts/${post}/like`, { token: OSCAR })).status).toBe(403);
    });

    it("answers 404 if the artist of the post is banned", async () => {
        const post = await givenHugoPost();
        await ban("hugo");
        expect((await request("POST", `/posts/${post}/like`, { token: OSCAR })).status).toBe(404);
    });
});

describe("GET /posts/:id/likes", () => {

    it("gives the artist of the post who likes it, one page at a time, and the rest only how many", async () => {
        const post = await givenHugoPost();
        await request("POST", `/posts/${post}/like`, { token: OSCAR });
        await request("POST", `/posts/${post}/like`, { token: MARCO });

        expect(await request("GET", `/posts/${post}/likes`, { token: HUGO })).toEqual({
            status: 200, body: { likes: [profile(marco), profile(oscar)], total: 2, nextCursor: null },
        });
        expect((await request("GET", `/posts/${post}/likes?limit=1`, { token: HUGO })).body)
            .toEqual({ likes: [profile(marco)], total: 2, nextCursor: "marco" });
        expect((await request("GET", `/posts/${post}/likes?limit=1&after=marco`, { token: HUGO })).body)
            .toEqual({ likes: [profile(oscar)], total: 2, nextCursor: null });

        expect(await request("GET", `/posts/${post}/likes`)).toEqual({ status: 200, body: { total: 2 } });
        expect((await request("GET", `/posts/${post}`)).body.post.likes).toBe(2);
        await givenUsers({ ...admin, username: "boss", authId: NEWCOMER });
        expect((await request("GET", `/posts/${post}/likes`, { token: NEWCOMER })).body).toEqual({ total: 2 });
    });

    it("says when each user liked the post with includeTimestamps", async () => {
        const post = await givenHugoPost();
        await request("POST", `/posts/${post}/like`, { token: OSCAR });
        expect((await request("GET", `/posts/${post}/likes?includeTimestamps=true`, { token: HUGO })).body)
            .toEqual({ likes: [{ ...profile(oscar), likedAt: expect.stringMatching(ISO_DATE) }], total: 1, nextCursor: null });
        expect((await request("GET", `/posts/${post}/likes?includeTimestamps=true`)).body).toEqual({ total: 1 });
        expect((await request("GET", `/posts/${post}/likes?includeTimestamps=yes`, { token: HUGO })).status).toBe(400);
    });

    it("leaves banned users out, and answers 404 if there is no such post or its artist is banned", async () => {
        const post = await givenHugoPost();
        await request("POST", `/posts/${post}/like`, { token: MARCO });
        await ban("marco");
        expect((await request("GET", `/posts/${post}/likes`, { token: HUGO })).body).toEqual({ likes: [], total: 0, nextCursor: null });
        expect((await request("GET", `/posts/${post}`)).body.post.likes).toBe(0);
        expect((await request("GET", "/posts/9/likes")).status).toBe(404);
        await ban("hugo");
        expect((await request("GET", `/posts/${post}/likes`)).status).toBe(404);
    });

    it("answers 400 if limit is not valid, and 401 if the token is invalid", async () => {
        const post = await givenHugoPost();
        expect((await request("GET", `/posts/${post}/likes?limit=abc`)).status).toBe(400);
        expect((await request("GET", `/posts/${post}/likes`, { token: "bad" })).status).toBe(401);
    });
});

/** Likes the post, as the user with the given token */
const like = (post: number, token: string) => request("POST", `/posts/${post}/like`, { token });

/** The ids of the posts of a page, and whether the user making the request likes each */
const liked = (res: { body: { posts: { id: number; liked: boolean }[] } }) => res.body.posts.map(p => [p.id, p.liked]);

describe("GET /users/me/liked-posts", () => {

    it("lists the posts the user likes, the latest liked first, one page at a time", async () => {
        const first = await givenHugoPost();
        const second = await givenPost(hugoPost);
        await givenPost(hugoPost);
        await like(second, OSCAR);
        await like(first, OSCAR);

        const all = await request("GET", "/users/me/liked-posts", { token: OSCAR });
        expect([all.status, liked(all), all.body.total, all.body.nextCursor]).toEqual([200, [[first, true], [second, true]], 2, null]);
        expect(all.body.posts[0]).toMatchObject({ id: first, owner: "hugo", likes: 1, liked: true });

        const page = await request("GET", "/users/me/liked-posts?limit=1", { token: OSCAR });
        expect([liked(page), page.body.total, page.body.nextCursor]).toEqual([[[first, true]], 2, first]);
        const next = await request("GET", `/users/me/liked-posts?limit=1&after=${first}`, { token: OSCAR });
        expect([liked(next), next.body.total, next.body.nextCursor]).toEqual([[[second, true]], 2, null]);

        expect((await request("GET", "/users/me/liked-posts", { token: MARCO })).body).toEqual({ posts: [], total: 0, nextCursor: null });
    });

    it("says when the user liked each post with includeTimestamps", async () => {
        const post = await givenHugoPost();
        await like(post, OSCAR);
        const timed = await request("GET", "/users/me/liked-posts?includeTimestamps=true", { token: OSCAR });
        expect(timed.body.posts[0]).toMatchObject({ id: post, likedAt: expect.stringMatching(ISO_DATE) });
        expect((await request("GET", "/users/me/liked-posts", { token: OSCAR })).body.posts[0]).not.toHaveProperty("likedAt");
        const other = await request("GET", "/users/oscar/liked-posts?includeTimestamps=true");
        expect(other.body.posts[0]).toMatchObject({ id: post, likedAt: timed.body.posts[0].likedAt });
        expect((await request("GET", "/users/me/liked-posts?includeTimestamps=yes", { token: OSCAR })).status).toBe(400);
    });

    it("hides the posts of banned artists", async () => {
        const post = await givenHugoPost();
        await like(post, OSCAR);
        await ban("hugo");
        expect((await request("GET", "/users/me/liked-posts", { token: OSCAR })).body).toEqual({ posts: [], total: 0, nextCursor: null });
    });

    it("answers 400 if limit or after are not valid, 401 without token, 403 to banned users and 404 if the user has not signed up", async () => {
        await givenHugoPost();
        expect((await request("GET", "/users/me/liked-posts?limit=abc", { token: OSCAR })).status).toBe(400);
        expect((await request("GET", "/users/me/liked-posts?after=abc", { token: OSCAR })).status).toBe(400);
        expect((await request("GET", "/users/me/liked-posts")).status).toBe(401);
        expect((await request("GET", "/users/me/liked-posts", { token: NEWCOMER })).status).toBe(404);
        await ban("oscar");
        expect((await request("GET", "/users/me/liked-posts", { token: OSCAR })).status).toBe(403);
    });
});

describe("GET /users/:username/liked-posts", () => {

    it("lists the posts the user likes to anyone, the latest liked first, telling whether the user making the request likes each", async () => {
        const first = await givenHugoPost();
        const second = await givenPost(hugoPost);
        await like(first, MARCO);
        await like(second, MARCO);
        await like(first, OSCAR);

        const anonymous = await request("GET", "/users/marco/liked-posts");
        expect([anonymous.status, liked(anonymous), anonymous.body.total, anonymous.body.nextCursor])
            .toEqual([200, [[second, false], [first, false]], 2, null]);
        expect(liked(await request("GET", "/users/marco/liked-posts", { token: OSCAR }))).toEqual([[second, false], [first, true]]);
        expect(liked(await request("GET", "/users/marco/liked-posts", { token: MARCO }))).toEqual([[second, true], [first, true]]);

        const page = await request("GET", "/users/marco/liked-posts?limit=1");
        expect([liked(page), page.body.total, page.body.nextCursor]).toEqual([[[second, false]], 2, second]);
        const next = await request("GET", `/users/marco/liked-posts?limit=1&after=${second}`);
        expect([liked(next), next.body.nextCursor]).toEqual([[[first, false]], null]);
    });

    it("hides the posts of banned artists, and the banned user making the request likes none", async () => {
        const post = await givenHugoPost();
        await like(post, MARCO);
        await like(post, OSCAR);
        await ban("oscar");
        expect(liked(await request("GET", "/users/marco/liked-posts", { token: OSCAR }))).toEqual([[post, false]]);
        await ban("hugo");
        expect((await request("GET", "/users/marco/liked-posts")).body).toEqual({ posts: [], total: 0, nextCursor: null });
    });

    it("answers 404 if there is no such user, or it is banned unless the user making the request is an admin", async () => {
        const post = await givenHugoPost();
        await like(post, MARCO);
        await ban("marco");
        expect(await request("GET", "/users/nobody/liked-posts")).toEqual({ status: 404, body: { error: "User not found" } });
        expect((await request("GET", "/users/marco/liked-posts", { token: OSCAR })).status).toBe(404);
        await givenUsers({ ...admin, username: "boss", authId: NEWCOMER });
        expect(liked(await request("GET", "/users/marco/liked-posts", { token: NEWCOMER }))).toEqual([[post, false]]);
    });

    it("answers 400 if limit or after are not valid, and 401 if the token is invalid", async () => {
        await givenHugoPost();
        expect((await request("GET", "/users/marco/liked-posts?limit=abc")).status).toBe(400);
        expect((await request("GET", "/users/marco/liked-posts?after=abc")).status).toBe(400);
        expect((await request("GET", "/users/marco/liked-posts", { token: "bad" })).status).toBe(401);
    });
});
