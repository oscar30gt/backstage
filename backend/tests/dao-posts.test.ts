// Calls every PostDAO method, as the app does (backstage_dev on sisinf_dev), and checks the result.

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import {
    ebroConcert, givenArtists, givenComment, givenPost, givenUsers, hugo, hugoArtist, hugoPost, marco, marcoArtist, oscar,
} from "./utils/sample-data.ts";
import { Database, type Transaction } from "../src/persistence/database.ts";
import { InvalidValueError, ReferenceNotFoundError } from "../src/persistence/errors.ts";
import { LikeDAO } from "../src/persistence/tables/likes.ts";
import { PostDAO, type LikedPostSearch, type PostFilter, type PostSearch } from "../src/persistence/tables/posts.ts";
import { UserDAO } from "../src/persistence/tables/users.ts";

const testDb = useTestDatabase(import.meta.url);

const tx = <T>(work: (t: Transaction) => Promise<T>): Promise<T> => Database.transaction(work);

/** hugo and marco as artists */
async function givenTheArtists(): Promise<void> {
    await givenUsers(hugo, marco);
    await givenArtists(hugoArtist, marcoArtist);
}

/** A filter that matches every post */
const ALL: PostFilter = { artists: null, createdFrom: null, createdUntil: null, maxAgeRating: null, genres: null, type: null };

/** The ids of the posts that match the search, in a page of 10 */
const search = (filter: Partial<PostSearch>): Promise<number[]> =>
    tx(async t => (await PostDAO.search(t, { ...ALL, limit: 10, after: null, ...filter })).map(p => p.id));

describe("reads", () => {

    it("finds a post, with every column mapped, its mentions and its concerts by start time", async () => {
        await givenTheArtists();
        const later = { ...ebroConcert, startTime: "2027-02-01T20:00:00" };
        const id = await givenPost(hugoPost, [later, ebroConcert], ["marco"]);
        const post = await tx(t => PostDAO.findById(t, id));
        expect(post).toEqual({ ...hugoPost, id, creationDate: expect.any(Date), mentions: ["marco"], concerts: [2, 1], likeCount: 0, commentCount: 0, liked: false });
        expect(await tx(t => PostDAO.findById(t, id + 1))).toBeNull();
    });

    it("counts the likes and the comments that reply to none, leaving banned users out", async () => {
        await givenTheArtists();
        await givenUsers(oscar);
        const id = await givenPost(hugoPost);
        await tx(async t => {
            for (const username of ["oscar", "marco"]) await LikeDAO.insert(t, username, id);
        });
        const first = await givenComment("oscar", id);
        await givenComment("marco", id);
        await givenComment("hugo", id, first);
        await tx(t => UserDAO.setBanned(t, "marco", true));
        const post = await tx(t => PostDAO.findById(t, id));
        expect([post?.likeCount, post?.commentCount]).toEqual([1, 1]);
        expect((await tx(t => PostDAO.search(t, { ...ALL, limit: 10, after: null })))[0]).toMatchObject({ likeCount: 1, commentCount: 1 });
    });

    it("hides the posts of banned artists, and banned mentioned artists, unless includeBanned is true", async () => {
        await givenTheArtists();
        const id = await givenPost(hugoPost, [ebroConcert], ["marco"]);
        await tx(t => UserDAO.setBanned(t, "marco", true));
        expect((await tx(t => PostDAO.findById(t, id)))?.mentions).toEqual([]);
        await tx(t => UserDAO.setBanned(t, "hugo", true));
        expect(await tx(t => PostDAO.findById(t, id))).toBeNull();
        expect((await tx(t => PostDAO.findById(t, id, true)))?.id).toBe(id);
        expect(await search({})).toEqual([]);
    });

    it("finds the posts with the given ids, leaving out missing ones and those of banned artists", async () => {
        await givenTheArtists();
        const hugos = await givenPost(hugoPost);
        const marcos = await givenPost({ ...hugoPost, owner: "marco" });
        const found = async () => (await tx(t => PostDAO.findAllById(t, [marcos, hugos, 99]))).map(p => p.id).sort();
        expect(await found()).toEqual([hugos, marcos]);
        expect(await tx(t => PostDAO.findAllById(t, []))).toEqual([]);
        await tx(t => UserDAO.setBanned(t, "marco", true));
        expect(await found()).toEqual([hugos]);
    });

    it("lists posts newest first, limiting the page and starting it after a post", async () => {
        await givenTheArtists();
        const first = await givenPost(hugoPost);
        const second = await givenPost(hugoPost);
        expect(await search({})).toEqual([second, first]);
        expect(await search({ limit: 1 })).toEqual([second]);
        expect(await search({ after: second })).toEqual([first]);
    });

    it("finds the posts owned by or mentioning any of the artists", async () => {
        await givenTheArtists();
        const own = await givenPost(hugoPost);
        const mention = await givenPost(hugoPost, [ebroConcert], ["marco"]);
        const marcos = await givenPost({ ...hugoPost, owner: "marco" });
        expect(await search({ artists: ["marco"] })).toEqual([marcos, mention]);
        expect(await search({ artists: ["hugo"] })).toEqual([mention, own]);
        expect(await search({ artists: ["nobody"] })).toEqual([]);
    });

    it("finds the posts created between two UTC days, both included", async () => {
        await givenTheArtists();
        const id = await givenPost(hugoPost);
        await testDb.admin.query(`UPDATE sisinf_dev.posts SET creation_date = '2026-10-30T23:59:59Z' WHERE id = $1`, [id]);
        expect(await search({ createdFrom: "2026-10-30", createdUntil: "2026-10-30" })).toEqual([id]);
        expect(await search({ createdFrom: "2026-10-31" })).toEqual([]);
        expect(await search({ createdUntil: "2026-10-29" })).toEqual([]);
    });

    it("finds the posts up to an age rating, and those without one", async () => {
        await givenTheArtists();
        const unrated = await givenPost(hugoPost);
        const adults = await givenPost({ ...hugoPost, ageRating: 18 });
        expect(await search({ maxAgeRating: 18 })).toEqual([adults, unrated]);
        expect(await search({ maxAgeRating: 16 })).toEqual([unrated]);
    });

    it("finds the posts with any of the genres", async () => {
        await givenTheArtists();
        const rock = await givenPost({ ...hugoPost, genre: "Rock" });
        await givenPost(hugoPost);
        expect(await search({ genres: ["Jazz", "Rock"] })).toEqual([rock]);
    });

    it("finds tours (several concerts) or singles (one)", async () => {
        await givenTheArtists();
        const single = await givenPost(hugoPost);
        const tour = await givenPost(hugoPost, [ebroConcert, ebroConcert]);
        expect(await search({ type: "tour" })).toEqual([tour]);
        expect(await search({ type: "single" })).toEqual([single]);
    });

    it("tells whether the viewer likes each post, and that nobody does without a viewer", async () => {
        await givenTheArtists();
        await givenUsers(oscar);
        const liked = await givenPost(hugoPost);
        const other = await givenPost(hugoPost);
        await tx(t => LikeDAO.insert(t, "oscar", liked));
        await tx(async t => {
            const likes = async (viewer?: string | null) =>
                (await PostDAO.search(t, { ...ALL, limit: 10, after: null }, viewer)).map(p => [p.id, p.liked]);
            expect(await likes("oscar")).toEqual([[other, false], [liked, true]]);
            expect(await likes("marco")).toEqual([[other, false], [liked, false]]);
            expect(await likes(null)).toEqual([[other, false], [liked, false]]);
            expect(await likes()).toEqual([[other, false], [liked, false]]);
            expect((await PostDAO.findById(t, liked, false, "oscar"))?.liked).toBe(true);
            expect((await PostDAO.findById(t, liked, false, "marco"))?.liked).toBe(false);
            expect((await PostDAO.findById(t, liked))?.liked).toBe(false);
        });
    });

    it("counts the posts that match the filter, on every page", async () => {
        await givenTheArtists();
        await givenPost(hugoPost);
        await givenPost({ ...hugoPost, genre: "Rock" });
        await tx(async t => {
            expect(await PostDAO.count(t, ALL)).toBe(2);
            expect(await PostDAO.count(t, { ...ALL, genres: ["Rock"] })).toBe(1);
        });
    });
});

describe("liked posts", () => {

    /** The ids of the posts the user likes, in a page of 10 */
    const searchLiked = (likedBy: string, search: Partial<LikedPostSearch> = {}): Promise<number[]> =>
        tx(async t => (await PostDAO.searchLiked(t, { likedBy, limit: 10, after: null, ...search })).map(p => p.id));

    /** Makes the user like the posts, each one in its own transaction: the later, the newer its like */
    const like = async (username: string, ...posts: number[]) => {
        for (const post of posts) await tx(t => LikeDAO.insert(t, username, post));
    };

    it("lists the posts a user likes, the latest liked first, limiting the page and starting it after a post", async () => {
        await givenTheArtists();
        await givenUsers(oscar);
        const first = await givenPost(hugoPost);
        const second = await givenPost(hugoPost);
        await givenPost(hugoPost);
        await like("oscar", second, first);
        expect(await searchLiked("oscar")).toEqual([first, second]);
        expect(await searchLiked("oscar", { limit: 1 })).toEqual([first]);
        expect(await searchLiked("oscar", { after: first })).toEqual([second]);
        expect(await searchLiked("marco")).toEqual([]);
    });

    it("breaks ties between likes of the same moment by post id, newest first", async () => {
        await givenTheArtists();
        await givenUsers(oscar);
        const first = await givenPost(hugoPost);
        const second = await givenPost(hugoPost);
        // In one transaction, both likes get the same creation date
        await tx(async t => {
            await LikeDAO.insert(t, "oscar", first);
            await LikeDAO.insert(t, "oscar", second);
        });
        expect(await searchLiked("oscar")).toEqual([second, first]);
        expect(await searchLiked("oscar", { after: second })).toEqual([first]);
    });

    it("says when the user liked each post", async () => {
        await givenTheArtists();
        await givenUsers(oscar);
        const post = await givenPost(hugoPost);
        await like("oscar", post);
        const [likedAt] = (await testDb.admin.query<{ date: Date }>(`SELECT creation_date AS date FROM sisinf_dev.likes`)).rows;
        const posts = await tx(t => PostDAO.searchLiked(t, { likedBy: "oscar", limit: 10, after: null }));
        expect(posts.map(p => [p.id, p.likeDate])).toEqual([[post, likedAt!.date]]);
    });

    it("gives an empty page after a post the user no longer likes", async () => {
        await givenTheArtists();
        await givenUsers(oscar);
        const first = await givenPost(hugoPost);
        const second = await givenPost(hugoPost);
        await like("oscar", first, second);
        await tx(t => LikeDAO.delete(t, "oscar", second));
        expect(await searchLiked("oscar", { after: second })).toEqual([]);
    });

    it("tells whether the viewer likes each post, hides and does not count the posts of banned artists", async () => {
        await givenTheArtists();
        await givenUsers(oscar);
        const hugos = await givenPost(hugoPost);
        const marcos = await givenPost({ ...hugoPost, owner: "marco" });
        await like("oscar", hugos, marcos);
        await like("hugo", hugos);
        await tx(async t => {
            const liked = async (viewer?: string | null) =>
                (await PostDAO.searchLiked(t, { likedBy: "oscar", limit: 10, after: null }, viewer)).map(p => [p.id, p.liked]);
            expect(await liked("oscar")).toEqual([[marcos, true], [hugos, true]]);
            expect(await liked("hugo")).toEqual([[marcos, false], [hugos, true]]);
            expect(await liked()).toEqual([[marcos, false], [hugos, false]]);
            expect(await PostDAO.countLiked(t, "oscar")).toBe(2);
            expect(await PostDAO.countLiked(t, "marco")).toBe(0);
            await UserDAO.setBanned(t, "marco", true);
            expect(await liked("oscar")).toEqual([[hugos, true]]);
            expect(await PostDAO.countLiked(t, "oscar")).toBe(1);
        });
    });
});

describe("writes", () => {

    it("inserts a post, and returns it with its id and creation date", async () => {
        await givenTheArtists();
        const post = await tx(t => PostDAO.insert(t, hugoPost));
        expect(post).toEqual({ ...hugoPost, id: 1, creationDate: expect.any(Date) });
    });

    it("rejects the post of a user that is not an artist", async () => {
        await expect(tx(t => PostDAO.insert(t, hugoPost))).rejects.toBeInstanceOf(ReferenceNotFoundError);
    });

    it("rejects a banner URL over 512 characters", async () => {
        await givenTheArtists();
        expect((await tx(t => PostDAO.insert(t, { ...hugoPost, bannerUrl: "x".repeat(512) }))).bannerUrl).toHaveLength(512);
        await expect(tx(t => PostDAO.insert(t, { ...hugoPost, bannerUrl: "x".repeat(513) })))
            .rejects.toMatchObject({ rule: "url_length" });
    });

    it("deletes a post with its concerts and mentions, saying whether it existed", async () => {
        await givenTheArtists();
        const id = await givenPost(hugoPost, [ebroConcert], ["marco"]);
        expect(await tx(t => PostDAO.delete(t, id))).toBe(true);
        expect(await tx(t => PostDAO.delete(t, id))).toBe(false);
        const { rows } = await testDb.admin.query(
            `SELECT (SELECT count(*) FROM sisinf_dev.concerts)::int AS concerts, (SELECT count(*) FROM sisinf_dev.mentions)::int AS mentions`);
        expect(rows).toEqual([{ concerts: 0, mentions: 0 }]);
    });

    it("loses the posts of an artist when its user is deleted", async () => {
        await givenTheArtists();
        const id = await givenPost(hugoPost);
        await tx(t => UserDAO.delete(t, "hugo"));
        expect(await tx(t => PostDAO.findById(t, id, true))).toBeNull();
    });
});
