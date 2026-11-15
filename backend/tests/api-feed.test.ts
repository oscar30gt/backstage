// The Feed endpoint of API_REFERENCE.md (Search and Feed): posts with upcoming concerts, drawn at random
// but weighted by the genres the user likes and the artists it follows.

import { describe, expect, it, vi } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { startApi } from "./utils/api.ts";
import {
    HUGO, MARCO, OSCAR, ebroConcert, givenArtists, givenFollows, givenGenres, givenPost, givenUsers,
    hugo, hugoArtist, hugoPost, marco, marcoArtist, oscar,
} from "./utils/sample-data.ts";

vi.mock("../src/lib/supabase.ts", () => import("./utils/supabase-mock.ts"));

const testDb = useTestDatabase(import.meta.url);
const request = startApi();

/** A concert at ebro that already took place */
const pastConcert = { ...ebroConcert, startTime: "2020-01-15T21:00:00" };

/** oscar as a fan, with its genre map, hugo and marco as artists */
async function givenWorld(): Promise<void> {
    await givenUsers(oscar, hugo, marco);
    await givenArtists(hugoArtist, marcoArtist);
    await givenGenres("oscar", ["pop", "indie", "folk"]);
}

/** Inserts posts of hugo at once, each with one upcoming concert */
async function givenManyPosts(count: number): Promise<void> {
    await testDb.admin.query(`INSERT INTO posts (title, owner) SELECT 'Post ' || i, 'hugo' FROM generate_series(1, $1::int) AS i`, [count]);
    await testDb.admin.query(`INSERT INTO concerts (post, start_time, venue_name) SELECT id, '2027-01-15 21:00', 'Sala' FROM posts`);
}

type FeedResponse = { body: { posts: { id: number }[] } };

/** The ids of the posts of a response, in the order drawn */
const ids = (res: FeedResponse) => res.body.posts.map(p => p.id);

/** The ids of the posts of a response, sorted, to compare them ignoring the order drawn */
const sorted = (res: FeedResponse) => ids(res).sort((a, b) => a - b);

/** A seen parameter with the ids from 1 to count */
const seenUpTo = (count: number) => Array.from({ length: count }, (_, i) => i + 1).join(",");

describe("GET /feed", () => {

    it("returns every post with an upcoming concert, each once, and none whose concerts are all past", async () => {
        await givenWorld();
        const upcoming = await givenPost(hugoPost);
        const tour = await givenPost({ ...hugoPost, owner: "marco" }, [pastConcert, ebroConcert]);
        await givenPost(hugoPost, [pastConcert]);

        const res = await request("GET", "/feed");
        expect(res.status).toBe(200);
        expect(sorted(res)).toEqual([upcoming, tour]);
        expect(res.body.posts.find((p: { id: number }) => p.id === upcoming)).toEqual({
            id: upcoming, title: "Hugo en directo", description: null, bannerUrl: null, themeColor: "#000000", genre: null,
            ageRating: null, commentsEnabled: true, owner: "hugo", creationDate: expect.any(String), mentions: [],
            dates: [upcoming], likes: 0, comments: 0, liked: false,
        });
    });

    it("leaves out the posts in seen, the user's own posts and those of banned artists", async () => {
        await givenWorld();
        const first = await givenPost(hugoPost);
        const second = await givenPost(hugoPost);
        const third = await givenPost(hugoPost);
        const marcos = await givenPost({ ...hugoPost, owner: "marco" });

        expect(sorted(await request("GET", `/feed?seen=${first},${third},${first}`))).toEqual([second, marcos]);
        expect(sorted(await request("GET", "/feed?seen=,"))).toEqual([first, second, third, marcos]);
        expect(sorted(await request("GET", "/feed", { token: HUGO }))).toEqual([marcos]);
        expect(sorted(await request("GET", "/feed", { token: MARCO }))).toEqual([first, second, third]);

        await testDb.admin.query(`UPDATE users SET is_banned = true WHERE username = 'hugo'`);
        expect(sorted(await request("GET", "/feed", { token: OSCAR }))).toEqual([marcos]);
    });

    it("draws 20 posts by default, and limit is clamped from 1 to 100", async () => {
        await givenWorld();
        await givenManyPosts(101);
        const count = async (query: string) => (await request("GET", `/feed${query}`)).body.posts.length;
        expect(await count("")).toBe(20);
        expect(await count("?limit=5")).toBe(5);
        expect(await count("?limit=0")).toBe(1);
        expect(await count("?limit=500")).toBe(100);
        expect(new Set(ids(await request("GET", "/feed?limit=100"))).size).toBe(100);
    });

    it("tells whether the user making the request likes each post", async () => {
        await givenWorld();
        const liked = await givenPost(hugoPost);
        const other = await givenPost(hugoPost);
        await request("POST", `/posts/${liked}/like`, { token: OSCAR });
        const likes = async (token?: string) => Object.fromEntries(
            (await request("GET", "/feed", { token })).body.posts.map((p: { id: number; liked: boolean }) => [p.id, p.liked]));
        expect(await likes(OSCAR)).toEqual({ [liked]: true, [other]: false });
        expect(await likes(MARCO)).toEqual({ [liked]: false, [other]: false });
        expect(await likes()).toEqual({ [liked]: false, [other]: false });
    });

    it("weights the posts by the artists the user follows and the genres it likes", async () => {
        await givenWorld();
        await givenFollows(["oscar", "hugo"]);
        // Score 2 + 25 (hugo is followed) + 25/19 (rock, not a favorite of oscar): about 28.3
        const followed = await givenPost({ ...hugoPost, genre: "rock" });
        // Score 2: no genre (weight 0), and marco is not followed
        await givenPost({ ...hugoPost, owner: "marco" });

        // The followed post comes first with a chance of 28.3 / 30.3, above 93%: 37 times out of 40 on average.
        // Fewer than 25 is about 8 standard deviations below that, a chance under one in 10^12, so this can't
        // fail in practice unless the weighting is broken (then it would come first about 20 times).
        let first = 0;
        for (let i = 0; i < 40; i++) {
            if (ids(await request("GET", "/feed?limit=1", { token: OSCAR }))[0] === followed) first++;
        }
        expect(first).toBeGreaterThanOrEqual(25);
    });

    it("answers 400 if a parameter is not valid, or one is repeated", async () => {
        for (const query of ["limit=abc", "seen=a", "seen=0", "seen=-1", "seen=1.5", `seen=${seenUpTo(501)}`, "seen=1&seen=2", "limit=1&limit=2"]) {
            expect((await request("GET", `/feed?${query}`)).status, query.slice(0, 40)).toBe(400);
        }
        expect((await request("GET", "/feed?seen=a")).body).toEqual({ error: "seen must be comma separated post ids" });
        expect((await request("GET", `/feed?seen=${seenUpTo(501)}`)).body).toEqual({ error: "seen can have at most 500 ids" });
        // Repeats count once
        expect((await request("GET", `/feed?seen=${seenUpTo(500)},1`)).status).toBe(200);
    });

    it("answers 401 with an invalid token", async () => {
        expect((await request("GET", "/feed", { token: "invalid" })).status).toBe(401);
    });
});
