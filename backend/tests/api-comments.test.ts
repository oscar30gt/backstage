// The Comments section of API_REFERENCE.md: comments on posts and their replies.

import { describe, expect, it, vi } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { startApi } from "./utils/api.ts";
import {
    HUGO, MARCO, NEWCOMER, OSCAR, admin, givenComment, givenHugoPost, givenPost, givenUsers, hugoPost,
} from "./utils/sample-data.ts";
import { Database } from "../src/persistence/database.ts";
import { UserDAO } from "../src/persistence/tables/users.ts";

vi.mock("../src/lib/supabase.ts", () => import("./utils/supabase-mock.ts"));

useTestDatabase(import.meta.url);
const request = startApi();

const ban = (username: string) => Database.transaction(t => UserDAO.setBanned(t, username, true));

/** Authors of the sample comments that are artists (see givenHugoPost) */
const ARTISTS = ["hugo", "marco"];

/** What the API should answer about a comment made with givenComment */
const commentRes = (id: number, author: string, post: number, parent: number | null = null, replies = 0) => ({
    id, content: "See you there!", author, post, parent, creationDate: expect.any(String), replies,
    authorIsArtist: ARTISTS.includes(author),
});

const ids = (items: { id: number }[]) => items.map(c => c.id);

describe("POST /posts/:id/comments", () => {

    it("comments on a post, or replies to one of its comments, and returns the comment", async () => {
        const post = await givenHugoPost();
        expect(await request("POST", `/posts/${post}/comments`, { token: OSCAR, body: { content: "See you there!" } }))
            .toEqual({ status: 201, body: { comment: commentRes(1, "oscar", post) } });
        expect(await request("POST", `/posts/${post}/comments`, { token: HUGO, body: { content: "See you there!", parent: 1 } }))
            .toEqual({ status: 201, body: { comment: commentRes(2, "hugo", post, 1) } });
        expect((await request("GET", "/comments/1")).body).toEqual({ comment: commentRes(1, "oscar", post, null, 1) });
        expect((await request("GET", `/posts/${post}`)).body.post.comments).toBe(1);
    });

    it("answers 400 if content or parent are not valid", async () => {
        const post = await givenHugoPost();
        for (const body of [{}, { content: " " }, { content: "x".repeat(2001) }, { content: "Hi", parent: "1" }, { content: "Hi", parent: 0 }]) {
            expect((await request("POST", `/posts/${post}/comments`, { token: OSCAR, body })).status, JSON.stringify(body).slice(0, 50)).toBe(400);
        }
    });

    it("answers 403 if comments are disabled, and to banned users", async () => {
        await givenHugoPost();
        const closed = await givenPost({ ...hugoPost, commentsEnabled: false });
        expect(await request("POST", `/posts/${closed}/comments`, { token: OSCAR, body: { content: "Hi" } }))
            .toEqual({ status: 403, body: { error: "Comments are disabled on this post" } });
        await ban("oscar");
        expect((await request("POST", "/posts/1/comments", { token: OSCAR, body: { content: "Hi" } })).status).toBe(403);
    });

    it("answers 401 without token, and 404 if the user has not signed up, the post or the parent do not exist", async () => {
        const post = await givenHugoPost();
        const other = await givenPost(hugoPost);
        const elsewhere = await givenComment("oscar", other);
        expect((await request("POST", `/posts/${post}/comments`, { body: { content: "Hi" } })).status).toBe(401);
        expect((await request("POST", `/posts/${post}/comments`, { token: NEWCOMER, body: { content: "Hi" } })).status).toBe(404);
        expect((await request("POST", "/posts/9/comments", { token: OSCAR, body: { content: "Hi" } })).status).toBe(404);
        for (const parent of [9, elsewhere]) {
            expect(await request("POST", `/posts/${post}/comments`, { token: OSCAR, body: { content: "Hi", parent } }))
                .toEqual({ status: 404, body: { error: "Parent comment not found" } });
        }
    });
});

describe("GET /posts/:id/comments", () => {

    it("lists the comments that reply to none, oldest first, one page at a time, with the total", async () => {
        const post = await givenHugoPost();
        const first = await givenComment("oscar", post);
        await givenComment("hugo", post, first);
        const second = await givenComment("marco", post);

        expect(await request("GET", `/posts/${post}/comments`)).toEqual({
            status: 200, body: { comments: [commentRes(first, "oscar", post, null, 1), commentRes(second, "marco", post)], total: 2, nextCursor: null },
        });
        const page = (await request("GET", `/posts/${post}/comments?limit=1`)).body;
        expect([ids(page.comments), page.total, page.nextCursor]).toEqual([[first], 2, first]);
        const next = (await request("GET", `/posts/${post}/comments?limit=1&after=${first}`)).body;
        expect([ids(next.comments), next.nextCursor]).toEqual([[second], null]);
    });

    it("hides the comments of banned users, and answers 404 if the artist of the post is banned", async () => {
        const post = await givenHugoPost();
        await givenComment("marco", post);
        await ban("marco");
        expect((await request("GET", `/posts/${post}/comments`)).body).toEqual({ comments: [], total: 0, nextCursor: null });
        await ban("hugo");
        expect((await request("GET", `/posts/${post}/comments`)).status).toBe(404);
    });

    it("answers 400 if limit or after are not valid", async () => {
        const post = await givenHugoPost();
        for (const query of ["limit=abc", "after=abc"]) {
            expect((await request("GET", `/posts/${post}/comments?${query}`)).status, query).toBe(400);
        }
    });
});

describe("GET /comments/:id and /comments/:id/replies", () => {

    it("returns a comment, and lists its replies oldest first with the total", async () => {
        const post = await givenHugoPost();
        const id = await givenComment("oscar", post);
        const first = await givenComment("hugo", post, id);
        const second = await givenComment("marco", post, id);
        expect(await request("GET", `/comments/${id}`)).toEqual({ status: 200, body: { comment: commentRes(id, "oscar", post, null, 2) } });
        expect(await request("GET", `/comments/${id}/replies?limit=1`)).toEqual({
            status: 200, body: { replies: [commentRes(first, "hugo", post, id)], total: 2, nextCursor: first },
        });
        expect(ids((await request("GET", `/comments/${id}/replies?after=${first}`)).body.replies)).toEqual([second]);
    });

    it("answers 404 if there is no such comment, or its author or the artist of its post is banned", async () => {
        const post = await givenHugoPost();
        const marcos = await givenComment("marco", post);
        const oscars = await givenComment("oscar", post);
        await ban("marco");
        for (const path of [`/comments/${marcos}`, `/comments/${marcos}/replies`, "/comments/9", "/comments/abc"]) {
            expect(await request("GET", path), path).toEqual({ status: 404, body: { error: "Comment not found" } });
        }
        await ban("hugo");
        expect((await request("GET", `/comments/${oscars}`)).status).toBe(404);
    });

    it("finds hidden comments for admins", async () => {
        const post = await givenHugoPost();
        const marcos = await givenComment("marco", post);
        await givenUsers({ ...admin, username: "boss", authId: NEWCOMER });
        await ban("marco");
        expect(await request("GET", `/comments/${marcos}`, { token: NEWCOMER })).toEqual({ status: 200, body: { comment: commentRes(marcos, "marco", post) } });
        expect((await request("GET", `/comments/${marcos}`, { token: OSCAR })).status).toBe(404);
    });
});

describe("DELETE /comments/:id", () => {

    it("deletes the comment with its replies, for its author, the artist of the post and admins", async () => {
        const post = await givenHugoPost();
        await givenUsers({ ...admin, username: "boss", authId: NEWCOMER });
        for (const token of [OSCAR, HUGO, NEWCOMER]) {
            const id = await givenComment("oscar", post);
            const reply = await givenComment("marco", post, id);
            expect(await request("DELETE", `/comments/${id}`, { token }), token).toEqual({ status: 204, body: null });
            expect((await request("GET", `/comments/${reply}`)).status).toBe(404);
        }
    });

    it("answers 403 to other users, and 404 if there is no such comment; admins find hidden ones", async () => {
        const post = await givenHugoPost();
        const id = await givenComment("oscar", post);
        expect(await request("DELETE", `/comments/${id}`, { token: MARCO })).toEqual({ status: 403, body: { error: "You cannot delete this comment" } });
        expect((await request("DELETE", "/comments/9", { token: OSCAR })).status).toBe(404);

        await givenUsers({ ...admin, username: "boss", authId: NEWCOMER });
        await ban("oscar");
        expect((await request("DELETE", `/comments/${id}`, { token: NEWCOMER })).status).toBe(204);
    });

    it("answers 401 without token, and 403 to banned users", async () => {
        const post = await givenHugoPost();
        const id = await givenComment("oscar", post);
        expect((await request("DELETE", `/comments/${id}`)).status).toBe(401);
        await ban("oscar");
        expect((await request("DELETE", `/comments/${id}`, { token: OSCAR })).status).toBe(403);
    });
});

describe("GET /users/me/comments", () => {

    it("lists the comments of the user, replies included, oldest first", async () => {
        const post = await givenHugoPost();
        const first = await givenComment("oscar", post);
        await givenComment("marco", post);
        const reply = await givenComment("oscar", post, first);

        expect(await request("GET", "/users/me/comments", { token: OSCAR })).toEqual({
            status: 200, body: { comments: [commentRes(first, "oscar", post, null, 1), commentRes(reply, "oscar", post, first)], total: 2, nextCursor: null },
        });
        expect((await request("GET", "/users/me/comments?limit=1", { token: OSCAR })).body).toMatchObject({ total: 2, nextCursor: first });
        expect(ids((await request("GET", `/users/me/comments?after=${first}`, { token: OSCAR })).body.comments)).toEqual([reply]);
    });

    it("hides the comments on the posts of banned artists", async () => {
        const post = await givenHugoPost();
        await givenComment("oscar", post);
        await ban("hugo");
        expect((await request("GET", "/users/me/comments", { token: OSCAR })).body).toEqual({ comments: [], total: 0, nextCursor: null });
    });

    it("answers 400 if after is not valid, 401 without token, 403 to banned users and 404 if not signed up", async () => {
        await givenHugoPost();
        expect((await request("GET", "/users/me/comments?after=0", { token: OSCAR })).status).toBe(400);
        expect((await request("GET", "/users/me/comments")).status).toBe(401);
        expect((await request("GET", "/users/me/comments", { token: NEWCOMER })).status).toBe(404);
        await ban("oscar");
        expect((await request("GET", "/users/me/comments", { token: OSCAR })).status).toBe(403);
    });
});
