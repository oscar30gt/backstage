// Calls every PostDAO method, as the app does (backstage_dev on sisinf_dev), and checks the result.

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import {
    HUGO, ebroConcert, givenArtists, givenComment, givenPost, givenUsers, hugo, hugoArtist, hugoPost, marco, marcoArtist, oscar,
} from "./utils/sample-data.ts";
import { Database } from "../src/lib/database.ts";
import { LikeDAO } from "../src/tables/likes.ts";
import { PostDAO, type LikedPostSearch, type PostFilter, type PostSearch } from "../src/tables/posts.ts";
import { UserDAO } from "../src/tables/users.ts";

const testDb = useTestDatabase(import.meta.url);

/** PostgreSQL error code (SQLSTATE) of a foreign key violation */
const FOREIGN_KEY_VIOLATION = "23503";
const CHECK_VIOLATION = "23514";

const tx = <T>(work: (db: Database) => Promise<T>): Promise<T> => Database.transaction(work);

/** hugo and marco as artists */
async function givenTheArtists(): Promise<void> {
    await givenUsers(hugo, marco);
    await givenArtists(hugoArtist, marcoArtist);
}

/** A filter that matches every post */
const ALL: PostFilter = { artists: null, createdFrom: null, createdUntil: null, maxAgeRating: null, genres: null, type: null };

/** The ids of the posts that match the search, in a page of 10 */
const search = (filter: Partial<PostSearch>): Promise<number[]> =>
    tx(async db => (await PostDAO.search(db, { ...ALL, limit: 10, after: null, ...filter })).map(p => p.id));

describe("reads", () => {

    it("finds a post, with every column mapped, its mentions and its concerts by start time", async () => {
        await givenTheArtists();
        const later = { ...ebroConcert, startTime: "2027-02-01T20:00:00" };
        const id = await givenPost(hugoPost, [later, ebroConcert], ["marco"]);
        const post = await tx(db => PostDAO.findById(db, id));
        expect(post).toEqual({ ...hugoPost, id, creationDate: expect.any(Date), mentions: ["marco"], concerts: [2, 1], likeCount: 0, commentCount: 0, liked: false });
        expect(await tx(db => PostDAO.findById(db, id + 1))).toBeNull();
    });

    it("counts the likes and the comments that reply to none, leaving banned users out", async () => {
        await givenTheArtists();
        await givenUsers(oscar);
        const id = await givenPost(hugoPost);
        await tx(async db => {
            for (const username of ["oscar", "marco"]) await LikeDAO.insert(db, username, id);
        });
        const first = await givenComment("oscar", id);
        await givenComment("marco", id);
        await givenComment("hugo", id, first);
        await tx(db => UserDAO.setBanned(db, "marco", true));
        const post = await tx(db => PostDAO.findById(db, id));
        expect([post?.likeCount, post?.commentCount]).toEqual([1, 1]);
        expect((await tx(db => PostDAO.search(db, { ...ALL, limit: 10, after: null })))[0]).toMatchObject({ likeCount: 1, commentCount: 1 });
    });

    it("hides the posts of banned artists, and banned mentioned artists, unless includeBanned is true", async () => {
        await givenTheArtists();
        const id = await givenPost(hugoPost, [ebroConcert], ["marco"]);
        await tx(db => UserDAO.setBanned(db, "marco", true));
        expect((await tx(db => PostDAO.findById(db, id)))?.mentions).toEqual([]);
        await tx(db => UserDAO.setBanned(db, "hugo", true));
        expect(await tx(db => PostDAO.findById(db, id))).toBeNull();
        expect((await tx(db => PostDAO.findById(db, id, true)))?.id).toBe(id);
        expect(await search({})).toEqual([]);
    });

    it("finds the posts with the given ids, leaving out missing ones and those of banned artists", async () => {
        await givenTheArtists();
        const hugos = await givenPost(hugoPost);
        const marcos = await givenPost({ ...hugoPost, owner: "marco" });
        const found = async () => (await tx(db => PostDAO.findAllById(db, [marcos, hugos, 99]))).map(p => p.id).sort();
        expect(await found()).toEqual([hugos, marcos]);
        expect(await tx(db => PostDAO.findAllById(db, []))).toEqual([]);
        await tx(db => UserDAO.setBanned(db, "marco", true));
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
        await tx(db => LikeDAO.insert(db, "oscar", liked));
        await tx(async db => {
            const likes = async (viewer?: string | null) =>
                (await PostDAO.search(db, { ...ALL, limit: 10, after: null }, viewer)).map(p => [p.id, p.liked]);
            expect(await likes("oscar")).toEqual([[other, false], [liked, true]]);
            expect(await likes("marco")).toEqual([[other, false], [liked, false]]);
            expect(await likes(null)).toEqual([[other, false], [liked, false]]);
            expect(await likes()).toEqual([[other, false], [liked, false]]);
            expect((await PostDAO.findById(db, liked, false, "oscar"))?.liked).toBe(true);
            expect((await PostDAO.findById(db, liked, false, "marco"))?.liked).toBe(false);
            expect((await PostDAO.findById(db, liked))?.liked).toBe(false);
        });
    });

    it("counts the posts that match the filter, on every page", async () => {
        await givenTheArtists();
        await givenPost(hugoPost);
        await givenPost({ ...hugoPost, genre: "Rock" });
        await tx(async db => {
            expect(await PostDAO.count(db, ALL)).toBe(2);
            expect(await PostDAO.count(db, { ...ALL, genres: ["Rock"] })).toBe(1);
        });
    });
});

describe("liked posts", () => {

    /** The ids of the posts the user likes, in a page of 10 */
    const searchLiked = (likedBy: string, search: Partial<LikedPostSearch> = {}): Promise<number[]> =>
        tx(async db => (await PostDAO.searchLiked(db, { likedBy, limit: 10, after: null, ...search })).map(p => p.id));

    /** Makes the user like the posts, each one in its own transaction: the later, the newer its like */
    const like = async (username: string, ...posts: number[]) => {
        for (const post of posts) await tx(db => LikeDAO.insert(db, username, post));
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
        await tx(async db => {
            await LikeDAO.insert(db, "oscar", first);
            await LikeDAO.insert(db, "oscar", second);
        });
        expect(await searchLiked("oscar")).toEqual([second, first]);
        expect(await searchLiked("oscar", { after: second })).toEqual([first]);
    });

    it("says when the user liked each post", async () => {
        await givenTheArtists();
        await givenUsers(oscar);
        const post = await givenPost(hugoPost);
        await like("oscar", post);
        const likedAt = await tx(db => db.queryOne<{ date: Date }>(`SELECT creation_date AS date FROM likes`));
        const posts = await tx(db => PostDAO.searchLiked(db, { likedBy: "oscar", limit: 10, after: null }));
        expect(posts.map(p => [p.id, p.likeDate])).toEqual([[post, likedAt!.date]]);
    });

    it("gives an empty page after a post the user no longer likes", async () => {
        await givenTheArtists();
        await givenUsers(oscar);
        const first = await givenPost(hugoPost);
        const second = await givenPost(hugoPost);
        await like("oscar", first, second);
        await tx(db => LikeDAO.delete(db, "oscar", second));
        expect(await searchLiked("oscar", { after: second })).toEqual([]);
    });

    it("tells whether the viewer likes each post, hides and does not count the posts of banned artists", async () => {
        await givenTheArtists();
        await givenUsers(oscar);
        const hugos = await givenPost(hugoPost);
        const marcos = await givenPost({ ...hugoPost, owner: "marco" });
        await like("oscar", hugos, marcos);
        await like("hugo", hugos);
        await tx(async db => {
            const liked = async (viewer?: string | null) =>
                (await PostDAO.searchLiked(db, { likedBy: "oscar", limit: 10, after: null }, viewer)).map(p => [p.id, p.liked]);
            expect(await liked("oscar")).toEqual([[marcos, true], [hugos, true]]);
            expect(await liked("hugo")).toEqual([[marcos, false], [hugos, true]]);
            expect(await liked()).toEqual([[marcos, false], [hugos, false]]);
            expect(await PostDAO.countLiked(db, "oscar")).toBe(2);
            expect(await PostDAO.countLiked(db, "marco")).toBe(0);
            await UserDAO.setBanned(db, "marco", true);
            expect(await liked("oscar")).toEqual([[hugos, true]]);
            expect(await PostDAO.countLiked(db, "oscar")).toBe(1);
        });
    });
});

describe("writes", () => {

    it("inserts a post, and returns it with its id and creation date", async () => {
        await givenTheArtists();
        const post = await tx(db => PostDAO.insert(db, hugoPost));
        expect(post).toEqual({ ...hugoPost, id: 1, creationDate: expect.any(Date) });
    });

    it("rejects the post of a user that is not an artist", async () => {
        await expect(tx(db => PostDAO.insert(db, hugoPost))).rejects.toMatchObject({ code: FOREIGN_KEY_VIOLATION });
    });

    it("rejects a banner URL over 512 characters", async () => {
        await givenTheArtists();
        expect((await tx(db => PostDAO.insert(db, { ...hugoPost, bannerUrl: "x".repeat(512) }))).bannerUrl).toHaveLength(512);
        await expect(tx(db => PostDAO.insert(db, { ...hugoPost, bannerUrl: "x".repeat(513) })))
            .rejects.toMatchObject({ code: CHECK_VIOLATION, constraint: "url_length" });
    });

    it("deletes a post with its concerts and mentions, saying whether it existed", async () => {
        await givenTheArtists();
        const id = await givenPost(hugoPost, [ebroConcert], ["marco"]);
        expect(await tx(db => PostDAO.delete(db, id))).toBe(true);
        expect(await tx(db => PostDAO.delete(db, id))).toBe(false);
        const { rows } = await testDb.admin.query(
            `SELECT (SELECT count(*) FROM sisinf_dev.concerts)::int AS concerts, (SELECT count(*) FROM sisinf_dev.mentions)::int AS mentions`);
        expect(rows).toEqual([{ concerts: 0, mentions: 0 }]);
    });

    it("loses the posts of an artist when its user is deleted", async () => {
        await givenTheArtists();
        const id = await givenPost(hugoPost);
        await tx(db => UserDAO.deleteByAuthId(db, HUGO));
        expect(await tx(db => PostDAO.findById(db, id, true))).toBeNull();
    });
});
