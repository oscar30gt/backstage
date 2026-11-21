// The Search section of API_REFERENCE.md: users, artists, posts and dates found together, by relevance.

import { describe, expect, it, vi } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { startApi } from "./utils/api.ts";
import {
    OSCAR, alto, ebroConcert, givenArtists, givenFollows, givenPost, givenUsers,
    hugo, hugoArtist, hugoPost, marco, marcoArtist, oscar, plaza,
} from "./utils/sample-data.ts";
import { Database } from "../src/persistence/database.ts";
import { UserDAO } from "../src/persistence/tables/users.ts";

vi.mock("../src/lib/supabase.ts", () => import("./utils/supabase-mock.ts"));

useTestDatabase(import.meta.url);
const request = startApi();

/** oscar as a fan, hugo and marco as artists */
async function givenWorld(): Promise<void> {
    await givenUsers(oscar, hugo, marco);
    await givenArtists(hugoArtist, marcoArtist);
}

type Result = { type: string; user?: { username: string }; post?: { id: number }; date?: { id: number } };

/** Each result as its type and key, e.g. "artist hugo" or "post 1" */
const keys = (res: { body: { results: Result[] } }) =>
    res.body.results.map(r => `${r.type} ${r.user?.username ?? r.post?.id ?? r.date?.id}`);

describe("GET /search", () => {

    it("finds users, artists and posts, the best matches first", async () => {
        await givenWorld();
        const post = await givenPost(hugoPost);

        const res = await request("GET", "/search?q=hugo");
        expect(res.status).toBe(200);
        expect(keys(res)).toEqual(["artist hugo", `post ${post}`]);
        expect(res.body.results[0]).toEqual({
            type: "artist", user: { username: "hugo", name: "Hugo García Sánchez", avatarUrl: "https://example.com/hugo.png" },
        });
        expect(res.body.results[1]).toEqual({ type: "post", post: expect.objectContaining({ id: post, title: "Hugo en directo", owner: "hugo" }) });
        expect([res.body.total, res.body.nextCursor]).toEqual([2, null]);

        // A word of the name, and the posts of an artist whose title doesn't match, after the artist
        expect(keys(await request("GET", "/search?q=grimal"))).toEqual(["user oscar"]);
        expect(keys(await request("GET", "/search?q=GARC"))).toEqual(["artist hugo", `post ${post}`]);
        expect(keys(await request("GET", "/search?q=nobody"))).toEqual([]);
    });

    it("ranks first what the user making the request follows and likes", async () => {
        await givenWorld();
        const hugos = await givenPost({ ...hugoPost, title: "Gira" });
        const marcos = await givenPost({ ...hugoPost, title: "Gira", owner: "marco" });

        expect(keys(await request("GET", "/search?q=gira"))).toEqual([`post ${hugos}`, `post ${marcos}`]);
        await request("POST", `/posts/${marcos}/like`, { token: OSCAR });
        expect(keys(await request("GET", "/search?q=gira", { token: OSCAR }))).toEqual([`post ${marcos}`, `post ${hugos}`]);
        await givenFollows(["oscar", "hugo"]);
        // Following its artist counts more than a like
        expect(keys(await request("GET", "/search?q=gira", { token: OSCAR }))).toEqual([`post ${hugos}`, `post ${marcos}`]);
    });

    it("finds the upcoming dates around a point, the closest first, only with a distance", async () => {
        await givenWorld();
        const past = { ...ebroConcert, startTime: "2020-01-15T21:00:00" };
        // Dates 1 (past), 2 (at ebro), 3 (at alto, about 66 km away) and 4 (at a custom venue, never near)
        await givenPost({ ...hugoPost, title: "Gira" }, [past, ebroConcert, { ...ebroConcert, venue: alto }, { ...ebroConcert, venue: plaza }]);
        const atEbro = "location=41.6488,-0.8891";

        const res = await request("GET", `/search?q=zaragoza&${atEbro}&max_distance=100000`);
        expect(keys(res)).toEqual(["date 2", "date 3"]);
        expect(res.body.results[0]).toEqual({ type: "date", date: expect.objectContaining({ id: 2, venue: expect.objectContaining({ name: "Sala del Ebro" }), startTime: "2027-01-15T21:00:00" }) });
        expect(keys(await request("GET", `/search?q=zaragoza&${atEbro}&max_distance=10000`))).toEqual(["date 2"]);
        expect(keys(await request("GET", "/search?q=zaragoza"))).toEqual([]);
    });

    it("pages with limit and the number of results shown, keeping the total of every page", async () => {
        await givenWorld();
        const post = await givenPost(hugoPost);
        const first = await request("GET", "/search?q=hugo&limit=1");
        expect([keys(first), first.body.total, first.body.nextCursor]).toEqual([["artist hugo"], 2, 1]);
        const second = await request("GET", "/search?q=hugo&limit=1&after=1");
        expect([keys(second), second.body.total, second.body.nextCursor]).toEqual([[`post ${post}`], 2, null]);
        const after = await request("GET", "/search?q=hugo&after=5");
        expect([keys(after), after.body.total, after.body.nextCursor]).toEqual([[], 2, null]);
    });

    it("hides banned users and their content", async () => {
        await givenWorld();
        await givenPost(hugoPost);
        await Database.transaction(t => UserDAO.setBanned(t, "hugo", true));
        expect((await request("GET", "/search?q=hugo&location=41.6488,-0.8891&max_distance=1000")).body)
            .toEqual({ results: [], total: 0, nextCursor: null });
    });

    it("answers 400 if a parameter is not valid, or one is repeated", async () => {
        for (const query of [
            "", "q=%20%20", `q=${"a".repeat(101)}`, "q=a&q=b", "q=a&after=-1", "q=a&after=abc", "q=a&limit=abc",
            "q=a&location=41,-0.8", "q=a&max_distance=1000", "q=a&location=abc&max_distance=1000",
        ]) {
            expect((await request("GET", `/search?${query}`)).status, query).toBe(400);
        }
    });
});
