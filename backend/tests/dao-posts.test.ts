// Calls every PostDAO method, as the app does (backstage_dev on sisinf_dev), and checks the result.

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import {
    HUGO, ebro, ebroConcert, givenArtists, givenComment, givenPost, givenUsers, givenVenues, hugo, hugoArtist, hugoPost, marco, marcoArtist, oscar,
} from "./utils/sample-data.ts";
import { Database } from "../src/lib/database.ts";
import { LikeDAO } from "../src/tables/likes.ts";
import { PostDAO, type PostFilter, type PostSearch } from "../src/tables/posts.ts";
import { UserDAO } from "../src/tables/users.ts";

const testDb = useTestDatabase(import.meta.url);

/** PostgreSQL error code (SQLSTATE) of a foreign key violation */
const FOREIGN_KEY_VIOLATION = "23503";

const tx = <T>(work: (db: Database) => Promise<T>): Promise<T> => Database.transaction(work);

/** hugo and marco as artists, and the venue ebro */
async function givenArtistsAndVenue(): Promise<void> {
    await givenUsers(hugo, marco);
    await givenArtists(hugoArtist, marcoArtist);
    await givenVenues(ebro);
}

/** A filter that matches every post */
const ALL: PostFilter = { artists: null, createdFrom: null, createdUntil: null, maxAgeRating: null, genres: null, type: null };

/** The ids of the posts that match the search, in a page of 10 */
const search = (filter: Partial<PostSearch>): Promise<number[]> =>
    tx(async db => (await PostDAO.search(db, { ...ALL, limit: 10, after: null, ...filter })).map(p => p.id));

describe("reads", () => {

    it("finds a post, with every column mapped, its mentions and its number of concerts", async () => {
        await givenArtistsAndVenue();
        const later = { ...ebroConcert, startTime: "2027-02-01T20:00:00" };
        const id = await givenPost(hugoPost, [later, ebroConcert], ["marco"]);
        const post = await tx(db => PostDAO.findById(db, id));
        expect(post).toEqual({ ...hugoPost, id, creationDate: expect.any(Date), mentions: ["marco"], concertCount: 2, likeCount: 0, commentCount: 0 });
        expect(await tx(db => PostDAO.findById(db, id + 1))).toBeNull();
    });

    it("counts the likes and the comments that reply to none, leaving banned users out", async () => {
        await givenArtistsAndVenue();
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
        await givenArtistsAndVenue();
        const id = await givenPost(hugoPost, [ebroConcert], ["marco"]);
        await tx(db => UserDAO.setBanned(db, "marco", true));
        expect((await tx(db => PostDAO.findById(db, id)))?.mentions).toEqual([]);
        await tx(db => UserDAO.setBanned(db, "hugo", true));
        expect(await tx(db => PostDAO.findById(db, id))).toBeNull();
        expect((await tx(db => PostDAO.findById(db, id, true)))?.id).toBe(id);
        expect(await search({})).toEqual([]);
    });

    it("lists posts newest first, limiting the page and starting it after a post", async () => {
        await givenArtistsAndVenue();
        const first = await givenPost(hugoPost);
        const second = await givenPost(hugoPost);
        expect(await search({})).toEqual([second, first]);
        expect(await search({ limit: 1 })).toEqual([second]);
        expect(await search({ after: second })).toEqual([first]);
    });

    it("finds the posts owned by or mentioning any of the artists", async () => {
        await givenArtistsAndVenue();
        const own = await givenPost(hugoPost);
        const mention = await givenPost(hugoPost, [ebroConcert], ["marco"]);
        const marcos = await givenPost({ ...hugoPost, owner: "marco" });
        expect(await search({ artists: ["marco"] })).toEqual([marcos, mention]);
        expect(await search({ artists: ["hugo"] })).toEqual([mention, own]);
        expect(await search({ artists: ["nobody"] })).toEqual([]);
    });

    it("finds the posts created between two UTC days, both included", async () => {
        await givenArtistsAndVenue();
        const id = await givenPost(hugoPost);
        await testDb.admin.query(`UPDATE sisinf_dev.posts SET creation_date = '2026-10-30T23:59:59Z' WHERE id = $1`, [id]);
        expect(await search({ createdFrom: "2026-10-30", createdUntil: "2026-10-30" })).toEqual([id]);
        expect(await search({ createdFrom: "2026-10-31" })).toEqual([]);
        expect(await search({ createdUntil: "2026-10-29" })).toEqual([]);
    });

    it("finds the posts up to an age rating, and those without one", async () => {
        await givenArtistsAndVenue();
        const unrated = await givenPost(hugoPost);
        const adults = await givenPost({ ...hugoPost, ageRating: 18 });
        expect(await search({ maxAgeRating: 18 })).toEqual([adults, unrated]);
        expect(await search({ maxAgeRating: 16 })).toEqual([unrated]);
    });

    it("finds the posts with any of the genres", async () => {
        await givenArtistsAndVenue();
        const rock = await givenPost({ ...hugoPost, genre: "rock" });
        await givenPost(hugoPost);
        expect(await search({ genres: ["jazz", "rock"] })).toEqual([rock]);
    });

    it("finds tours (several concerts) or singles (one)", async () => {
        await givenArtistsAndVenue();
        const single = await givenPost(hugoPost);
        const tour = await givenPost(hugoPost, [ebroConcert, ebroConcert]);
        expect(await search({ type: "tour" })).toEqual([tour]);
        expect(await search({ type: "single" })).toEqual([single]);
    });

    it("counts the posts that match the filter, on every page", async () => {
        await givenArtistsAndVenue();
        await givenPost(hugoPost);
        await givenPost({ ...hugoPost, genre: "rock" });
        await tx(async db => {
            expect(await PostDAO.count(db, ALL)).toBe(2);
            expect(await PostDAO.count(db, { ...ALL, genres: ["rock"] })).toBe(1);
        });
    });
});

describe("writes", () => {

    it("inserts a post, and returns it with its id and creation date", async () => {
        await givenArtistsAndVenue();
        const post = await tx(db => PostDAO.insert(db, hugoPost));
        expect(post).toEqual({ ...hugoPost, id: 1, creationDate: expect.any(Date) });
    });

    it("rejects the post of a user that is not an artist", async () => {
        await expect(tx(db => PostDAO.insert(db, hugoPost))).rejects.toMatchObject({ code: FOREIGN_KEY_VIOLATION });
    });

    it("deletes a post with its concerts and mentions, saying whether it existed", async () => {
        await givenArtistsAndVenue();
        const id = await givenPost(hugoPost, [ebroConcert], ["marco"]);
        expect(await tx(db => PostDAO.delete(db, id))).toBe(true);
        expect(await tx(db => PostDAO.delete(db, id))).toBe(false);
        const { rows } = await testDb.admin.query(
            `SELECT (SELECT count(*) FROM sisinf_dev.concerts)::int AS concerts, (SELECT count(*) FROM sisinf_dev.mentions)::int AS mentions`);
        expect(rows).toEqual([{ concerts: 0, mentions: 0 }]);
    });

    it("loses the posts of an artist when its user is deleted", async () => {
        await givenArtistsAndVenue();
        const id = await givenPost(hugoPost);
        await tx(db => UserDAO.deleteByAuthId(db, HUGO));
        expect(await tx(db => PostDAO.findById(db, id, true))).toBeNull();
    });
});
