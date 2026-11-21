// The Posts section of API_REFERENCE.md: the search, creation and deletion of posts.

import { describe, expect, it, vi } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { startApi } from "./utils/api.ts";
import {
    HUGO, MARCO, NEWCOMER, OSCAR, admin, alto, ebroConcert, givenArtists, givenPost, givenUsers,
    hugo, hugoArtist, hugoPost, marco, marcoArtist, oscar,
} from "./utils/sample-data.ts";
import { Database } from "../src/persistence/database.ts";
import { UserDAO } from "../src/persistence/tables/users.ts";

vi.mock("../src/lib/supabase.ts", () => import("./utils/supabase-mock.ts"));

const testDb = useTestDatabase(import.meta.url);
const request = startApi();

/** oscar as a fan, hugo and marco as artists */
async function givenWorld(): Promise<void> {
    await givenUsers(oscar, hugo, marco);
    await givenArtists(hugoArtist, marcoArtist);
}

/** What the API should answer about hugoPost, with the given id and date ids (by default, one date with the id of the post) */
const hugoPostRes = (id: number, dates = [id]) => ({
    id, title: "Hugo en directo", description: null, bannerUrl: null, themeColor: "#000000", genre: null, ageRating: null,
    commentsEnabled: true, owner: "hugo", creationDate: expect.any(String), mentions: [], dates, likes: 0, comments: 0, liked: false,
});

describe("GET /posts", () => {

    const ids = (res: { body: { posts: { id: number }[] } }) => res.body.posts.map(p => p.id);

    it("lists every post newest first, with the total", async () => {
        await givenWorld();
        await givenPost(hugoPost);
        await givenPost(hugoPost);
        expect(await request("GET", "/posts")).toEqual({
            status: 200, body: { posts: [hugoPostRes(2), hugoPostRes(1)], total: 2, nextCursor: null },
        });
    });

    it("pages with limit and the cursor, keeping the total of every page", async () => {
        await givenWorld();
        await givenPost(hugoPost);
        await givenPost(hugoPost);
        const first = await request("GET", "/posts?limit=1");
        expect([ids(first), first.body.total, first.body.nextCursor]).toEqual([[2], 2, 2]);
        const second = await request("GET", "/posts?limit=1&after=2");
        expect([ids(second), second.body.total, second.body.nextCursor]).toEqual([[1], 2, null]);
    });

    it("tells whether the user making the request likes each post, and rejects banned users with 403", async () => {
        await givenWorld();
        const liked = await givenPost(hugoPost);
        await givenPost(hugoPost);
        await request("POST", `/posts/${liked}/like`, { token: OSCAR });
        const likes = async (token?: string) => (await request("GET", "/posts", { token })).body.posts.map((p: { liked: boolean }) => p.liked);
        expect(await likes(OSCAR)).toEqual([false, true]);
        expect(await likes(MARCO)).toEqual([false, false]);
        expect(await likes()).toEqual([false, false]);
        await Database.transaction(t => UserDAO.setBanned(t, "oscar", true));
        expect((await request("GET", "/posts", { token: OSCAR })).status).toBe(403);
    });

    it("filters by artists, creation days, age rating, genres and type", async () => {
        await givenWorld();
        const rock = await givenPost({ ...hugoPost, genre: "Rock", ageRating: 18 });
        const tour = await givenPost(hugoPost, [ebroConcert, ebroConcert], ["marco"]);
        const marcos = await givenPost({ ...hugoPost, owner: "marco", genre: "Pop" });
        await testDb.admin.query(`UPDATE sisinf_dev.posts SET creation_date = '2026-10-30T12:00:00Z' WHERE id = $1`, [rock]);

        expect(ids(await request("GET", "/posts?artists=marco"))).toEqual([marcos, tour]);
        expect(ids(await request("GET", "/posts?artists=MARCO,%20nobody"))).toEqual([marcos, tour]);
        expect(ids(await request("GET", "/posts?created_after=2026-10-30&created_before=2026-10-30"))).toEqual([rock]);
        expect(ids(await request("GET", "/posts?created_before=2026-10-29"))).toEqual([]);
        expect(ids(await request("GET", "/posts?max_age_rating=16"))).toEqual([marcos, tour]);
        expect(ids(await request("GET", "/posts?genres=Rock,Pop"))).toEqual([marcos, rock]);
        expect((await request("GET", "/posts?genres=,")).body.total).toBe(3);
        expect(await request("GET", "/posts?genres=rock")).toEqual({ status: 400, body: { error: "Unknown genre: rock (in genres)" } });
        expect(ids(await request("GET", `/posts?genres=${encodeURIComponent("R&B")}`))).toEqual([]);
        expect(ids(await request("GET", "/posts?type=tour"))).toEqual([tour]);
        expect(ids(await request("GET", "/posts?type=single&artists=hugo"))).toEqual([rock]);
    });

    it("filters by the distance, start day and price of their dates, all met by the same date", async () => {
        await givenWorld();
        const atEbro = { ...ebroConcert, minPrice: 20, maxPrice: 40 };
        const atAlto = { ...ebroConcert, venue: alto, startTime: "2027-03-01T21:00:00", minPrice: 5, maxPrice: null };
        const single = await givenPost(hugoPost, [atEbro]);
        const tour = await givenPost(hugoPost, [atEbro, atAlto]);
        const free = await givenPost(hugoPost, [{ ...atAlto, minPrice: null }]);

        // ebro is in Zaragoza, alto about 66 km away
        const nearEbro = "location=41.6488,-0.8891&max_distance=10000";
        expect(ids(await request("GET", `/posts?${nearEbro}`))).toEqual([tour, single]);
        expect(ids(await request("GET", "/posts?starts_after=2027-02-01"))).toEqual([free, tour]);
        expect(ids(await request("GET", "/posts?starts_after=2027-01-15&starts_before=2027-01-15"))).toEqual([tour, single]);
        expect(ids(await request("GET", "/posts?max_price=10"))).toEqual([tour]);
        expect(ids(await request("GET", "/posts?min_price=30&max_price=50"))).toEqual([tour, single]);
        // The tour has a date near ebro and another one in March, but not both at once
        expect(ids(await request("GET", `/posts?${nearEbro}&starts_after=2027-02-01`))).toEqual([]);
        expect(ids(await request("GET", `/posts?${nearEbro}&max_price=10`))).toEqual([]);
    });

    it("hides the posts of banned artists, even from admins", async () => {
        await givenUsers(admin, { ...hugo, isBanned: true });
        await givenArtists(hugoArtist);
        await givenPost(hugoPost);
        expect((await request("GET", "/posts", { token: OSCAR })).body).toEqual({ posts: [], total: 0, nextCursor: null });
    });

    it("answers 400 if a parameter is not valid, or one is repeated", async () => {
        for (const query of [
            "limit=abc", "after=abc", "created_after=2026-02-30", "created_before=30-10-2026",
            "max_age_rating=adult", "type=album", "genres=a&genres=b", "genres=Rock,Trap",
            "location=41,-0.8", "max_distance=1000", "starts_after=2027-13-01", "min_price=-1", "max_price=cheap",
        ]) {
            expect((await request("GET", `/posts?${query}`)).status, query).toBe(400);
        }
    });
});

describe("POST /posts", () => {

    /** The venue ebro, as the API takes it */
    const venue = { name: "Sala del Ebro", location: { lat: 41.6488, lng: -0.8891 }, meta: { osmId: 1, city: "Zaragoza", country: "Spain" } };

    const body = {
        title: "Gira de otoño", description: "Two dates across Aragón.", bannerUrl: "https://example.com/gira.png",
        themeColor: "#1a2b3c", genre: "Indie", ageRating: 16, commentsEnabled: false, mentions: ["marco"],
        dates: [
            { venue, startTime: "2027-03-08T20:00:00Z", endTime: "2027-03-08T22:00", minPrice: 15, maxPrice: 30, ticketsUrl: "https://example.com/t" },
            { venue: { name: "Bar de la plaza" }, startTime: "2027-03-01T20:00:00" },
        ],
    };

    it("creates the post with its dates and mentions, and returns it", async () => {
        await givenWorld();
        const res = await request("POST", "/posts", { token: HUGO, body });
        const post = {
            id: 1, title: body.title, description: body.description, bannerUrl: body.bannerUrl, themeColor: body.themeColor,
            genre: "Indie", ageRating: 16, commentsEnabled: false, owner: "hugo", creationDate: expect.any(String),
            mentions: ["marco"], dates: [2, 1], likes: 0, comments: 0, liked: false,
        };
        expect(res).toEqual({ status: 201, body: { post } });
        expect((await request("GET", "/posts/1")).body).toEqual({ post });
        expect((await request("GET", "/dates/1")).body.date.venue).toEqual(venue);
        // A custom venue, without location nor meta
        expect((await request("GET", "/dates/2")).body.date.venue).toEqual({ name: "Bar de la plaza", location: null, meta: null });

        // The time zone is dropped: times are the local time of the venue
        const { rows } = await testDb.admin.query(`SELECT to_char(start_time, 'YYYY-MM-DD HH24:MI') AS start FROM sisinf_dev.concerts WHERE id = 1`);
        expect(rows).toEqual([{ start: "2027-03-08 20:00" }]);
    });

    it("fills the optional fields with their defaults", async () => {
        await givenWorld();
        const res = await request("POST", "/posts", { token: HUGO, body: { title: "Hugo en directo", themeColor: "#000000", dates: [{ venue, startTime: "2027-01-15T21:00" }] } });
        expect(res).toEqual({ status: 201, body: { post: hugoPostRes(1) } });
    });

    it("saves the genre as sent, and answers 400 to a genre not written as in the list", async () => {
        await givenWorld();
        expect((await request("POST", "/posts", { token: HUGO, body: { ...body, genre: "Hip-Hop" } })).body.post.genre).toBe("Hip-Hop");
        for (const genre of ["hip-hop", " Hip-Hop", "Trap"]) {
            expect(await request("POST", "/posts", { token: HUGO, body: { ...body, genre } }), genre)
                .toEqual({ status: 400, body: { error: `Unknown genre: ${genre} (in genre)` } });
        }
    });

    it("answers 400 if a field is missing or not valid", async () => {
        await givenWorld();
        const date = body.dates[1];
        for (const changes of [
            { title: undefined }, { title: "" }, { description: "" }, { bannerUrl: "x".repeat(513) }, { themeColor: "black" },
            { themeColor: "#12345" }, { genre: 5 }, { genre: " " }, { genre: "trap" }, { ageRating: -1 }, { ageRating: 100 }, { ageRating: 1.5 }, { commentsEnabled: "no" },
            { mentions: "marco" }, { mentions: [""] }, { mentions: Array(21).fill("marco") },
            { dates: undefined }, { dates: [] }, { dates: Array(101).fill(date) }, { dates: [{ ...date, venue: undefined }] },
            { dates: [{ ...date, venue: 1 }] }, { dates: [{ ...date, venue: "Sala" }] }, { dates: [{ ...date, venue: [venue] }] },
            { dates: [{ ...date, venue: { ...venue, name: undefined } }] }, { dates: [{ ...date, venue: { ...venue, name: "" } }] },
            { dates: [{ ...date, venue: { ...venue, name: "x".repeat(201) } }] }, { dates: [{ ...date, venue: { ...venue, location: { lat: 91, lng: 0 } } }] },
            { dates: [{ ...date, venue: { ...venue, location: "41,0" } }] }, { dates: [{ ...date, venue: { ...venue, meta: "osm" } }] },
            { dates: [{ ...date, venue: { ...venue, meta: [1] } }] }, { dates: [{ ...date, venue: { ...venue, meta: { note: "x".repeat(1024) } } }] },
            { dates: [{ ...date, startTime: undefined }] },
            { dates: [{ ...date, startTime: "2027-02-30T20:00" }] }, { dates: [{ ...date, startTime: "tomorrow" }] },
            { dates: [{ ...date, endTime: "2027-03-01T19:00" }] }, { dates: [{ ...date, minPrice: -1 }] },
            { dates: [{ ...date, maxPrice: 40000 }] }, { dates: [{ ...date, minPrice: 30, maxPrice: 15 }] },
            { dates: [{ ...date, ticketsUrl: "" }] }, { dates: [{ ...date, ticketsUrl: "x".repeat(513) }] }, { mentions: ["hugo"] },
        ]) {
            const res = await request("POST", "/posts", { token: HUGO, body: { ...body, ...changes } });
            expect(res.status, JSON.stringify(changes).slice(0, 100)).toBe(400);
        }
        expect((await request("GET", "/posts")).body.total).toBe(0);
    });

    it("answers 401 without token, 403 to banned users and non-artists, and 404 if the user has not signed up", async () => {
        await givenWorld();
        const BANNED = "00000000-0000-0000-0000-000000000009";
        await givenUsers({ ...oscar, username: "banned", authId: BANNED, isBanned: true });
        expect((await request("POST", "/posts", { body })).status).toBe(401);
        expect((await request("POST", "/posts", { token: BANNED, body })).status).toBe(403);
        expect(await request("POST", "/posts", { token: OSCAR, body })).toEqual({ status: 403, body: { error: "Only artists can create posts" } });
        expect((await request("POST", "/posts", { token: NEWCOMER, body })).status).toBe(404);
    });

    it("accepts URLs of up to 512 characters", async () => {
        await givenWorld();
        const url = "https://example.com/" + "x".repeat(512 - "https://example.com/".length);
        const dates = [{ ...body.dates[0], ticketsUrl: url }];
        expect((await request("POST", "/posts", { token: HUGO, body: { ...body, bannerUrl: url, dates } })).status).toBe(201);
    });

    it("answers 400 with a message if a venue meta is above 1 KB", async () => {
        await givenWorld();
        const dates = [{ ...body.dates[0], venue: { ...venue, meta: { note: "x".repeat(1024) } } }];
        expect(await request("POST", "/posts", { token: HUGO, body: { ...body, dates } }))
            .toEqual({ status: 400, body: { error: "venue.meta must be a JSON object of at most 1 KB" } });
    });

    it("answers 404 if a mentioned artist does not exist, creating nothing", async () => {
        await givenWorld();
        for (const mentions of [["nobody"], ["oscar"]]) {
            expect(await request("POST", "/posts", { token: HUGO, body: { ...body, mentions } }), mentions[0])
                .toEqual({ status: 404, body: { error: "Mentioned artist not found" } });
        }
        expect((await request("GET", "/posts")).body.total).toBe(0);
    });
});

describe("GET /posts/:id", () => {

    it("returns the post", async () => {
        await givenWorld();
        const id = await givenPost(hugoPost);
        expect(await request("GET", `/posts/${id}`)).toEqual({ status: 200, body: { post: hugoPostRes(id) } });
    });

    it("tells whether the user making the request likes it", async () => {
        await givenWorld();
        const id = await givenPost(hugoPost);
        await request("POST", `/posts/${id}/like`, { token: OSCAR });
        expect((await request("GET", `/posts/${id}`, { token: OSCAR })).body.post).toEqual({ ...hugoPostRes(id), likes: 1, liked: true });
        expect((await request("GET", `/posts/${id}`, { token: MARCO })).body.post).toEqual({ ...hugoPostRes(id), likes: 1, liked: false });
        expect((await request("GET", `/posts/${id}`)).body.post.liked).toBe(false);
    });

    it("answers 404 if there is no such post, the id is not valid, or its owner is banned", async () => {
        await givenUsers(marco, { ...hugo, isBanned: true });
        await givenArtists(hugoArtist);
        const id = await givenPost(hugoPost);
        for (const path of [`/posts/${id}`, "/posts/9", "/posts/abc"]) {
            expect(await request("GET", path, { token: MARCO }), path).toEqual({ status: 404, body: { error: "Post not found" } });
        }
    });

    it("finds the posts of banned artists for admins", async () => {
        await givenUsers(admin, { ...hugo, isBanned: true });
        await givenArtists(hugoArtist);
        const id = await givenPost(hugoPost);
        expect(await request("GET", `/posts/${id}`, { token: OSCAR })).toEqual({ status: 200, body: { post: hugoPostRes(id) } });
    });
});

describe("DELETE /posts/:id", () => {

    it("deletes the post, for its owner", async () => {
        await givenWorld();
        const id = await givenPost(hugoPost);
        expect(await request("DELETE", `/posts/${id}`, { token: HUGO })).toEqual({ status: 204, body: null });
        expect((await request("GET", `/posts/${id}`)).status).toBe(404);
    });

    it("deletes any post for admins, even of banned artists", async () => {
        await givenUsers(admin, { ...hugo, isBanned: true });
        await givenArtists(hugoArtist);
        const id = await givenPost(hugoPost);
        expect((await request("DELETE", `/posts/${id}`, { token: OSCAR })).status).toBe(204);
    });

    it("answers 403 to other users, and 404 if there is no such post", async () => {
        await givenWorld();
        const id = await givenPost(hugoPost);
        expect(await request("DELETE", `/posts/${id}`, { token: MARCO })).toEqual({ status: 403, body: { error: "You cannot delete this post" } });
        expect((await request("DELETE", `/posts/${id}`, { token: OSCAR })).status).toBe(403);
        expect((await request("DELETE", "/posts/9", { token: HUGO })).status).toBe(404);
        expect((await request("GET", `/posts/${id}`)).status).toBe(200);
    });

    it("answers 401 without token, 403 to banned users and 404 if the user has not signed up", async () => {
        await givenUsers({ ...hugo, isBanned: true });
        await givenArtists(hugoArtist);
        const id = await givenPost(hugoPost);
        expect((await request("DELETE", `/posts/${id}`)).status).toBe(401);
        expect((await request("DELETE", `/posts/${id}`, { token: HUGO })).status).toBe(403);
        expect((await request("DELETE", `/posts/${id}`, { token: NEWCOMER })).status).toBe(404);
    });
});
