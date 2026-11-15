// Calls every GenreAffinityDAO method, as the app does (backstage_dev on sisinf_dev), and checks the triggers
// of the database that change the weights when a user likes a post, wants to go to a concert or has been to one.

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import {
    OSCAR, givenArtists, givenGenres, givenPost, givenUsers, hugo, hugoArtist, hugoPost, marco, marcoArtist, oscar, readWeights,
} from "./utils/sample-data.ts";
import { Database } from "../src/lib/database.ts";
import { DuplicateError } from "../src/lib/daoError.ts";
import { GENRES, type Genre } from "../src/lib/genres.ts";
import { BeenDAO } from "../src/tables/been.ts";
import { GenreAffinityDAO, OTHER_GENRE_WEIGHT } from "../src/tables/genre_affinity.ts";
import { LikeDAO } from "../src/tables/likes.ts";
import { PostDAO } from "../src/tables/posts.ts";
import { UserDAO } from "../src/tables/users.ts";
import { WannaGoDAO } from "../src/tables/wanna_go.ts";

const testDb = useTestDatabase(import.meta.url);

const tx = <T>(work: (db: Database) => Promise<T>): Promise<T> => Database.transaction(work);

type Weights = Record<Genre, number>;

/** The favorites of oscar in these tests: rock is not one of them */
const FAVORITES: Genre[] = ["pop", "indie", "folk"];

/** The weights of a user that just signed up with `FAVORITES` */
const initial = (): Weights =>
    Object.fromEntries(GENRES.map(genre => [genre, FAVORITES.includes(genre) ? 25 : OTHER_GENRE_WEIGHT])) as Weights;

/** The sum of the weights */
const sum = (weights: Weights): number => Object.values(weights).reduce((total, weight) => total + weight, 0);

/** The weights after adding delta to a genre, as adjust_genre_affinity in genre_affinity.sql computes them */
function adjusted(weights: Weights, genre: Genre, delta: number): Weights {
    const raw = Object.fromEntries(Object.entries(weights).map(([g, w]) =>
        [g, Math.max((delta >= 0 ? w : w * (100 - delta) / 100) + (g === genre ? delta : 0), 0)])) as Weights;
    const total = sum(raw);
    return Object.fromEntries(Object.entries(raw).map(([g, w]) => [g, w * 100 / total])) as Weights;
}

/** Checks every weight, to 4 digits (they are real, float4, in the database) */
function expectWeights(actual: Weights, expected: Weights): void {
    expect(Object.keys(actual).sort()).toEqual([...GENRES].sort());
    for (const genre of GENRES) expect(actual[genre], genre).toBeCloseTo(expected[genre], 4);
}

/**
 * oscar as a fan with `FAVORITES`, hugo and marco as artists, and a post of hugo of the genre (null for none)
 * with one concert.
 * @returns the id of the post, which is also the id of its concert
 */
async function givenWorld(genre: Genre | null = "rock"): Promise<number> {
    await givenUsers(oscar, hugo, marco);
    await givenArtists(hugoArtist, marcoArtist);
    await givenGenres("oscar", FAVORITES);
    return givenPost({ ...hugoPost, genre });
}

describe("insertInitial", () => {

    it("creates the 22 genres of the user, 25 for the favorites and 25/19 for the rest, summing 100", async () => {
        await givenUsers(oscar);
        await givenGenres("oscar", FAVORITES);
        const rows = await tx(db => GenreAffinityDAO.findByUsername(db, "oscar"));
        expect(rows.map(row => row.genre)).toEqual([...GENRES].sort());
        expectWeights(await readWeights("oscar"), initial());
        expect(OTHER_GENRE_WEIGHT).toBeCloseTo(25 / 19, 10);
        expect(sum(await readWeights("oscar"))).toBeCloseTo(100, 3);
    });

    it("rejects creating them twice", async () => {
        await givenUsers(oscar);
        await givenGenres("oscar", FAVORITES);
        await expect(givenGenres("oscar", ["jazz", "soul", "blues"])).rejects.toThrow(DuplicateError);
        expectWeights(await readWeights("oscar"), initial());
    });

    it("finds no rows for a user without them", async () => {
        await givenUsers(oscar);
        expect(await tx(db => GenreAffinityDAO.findByUsername(db, "oscar"))).toEqual([]);
    });
});

describe("triggers", () => {

    it("raise the genre of a liked post and lower the others proportionally, keeping the sum at 100", async () => {
        const post = await givenWorld();
        await tx(db => LikeDAO.insert(db, "oscar", post));
        const weights = await readWeights("oscar");
        expectWeights(weights, adjusted(initial(), "rock", 1));
        expect(weights.rock).toBeGreaterThan(initial().rock);
        expect(weights.pop).toBeLessThan(25);
        expect(weights.pop / weights.jazz).toBeCloseTo(25 / OTHER_GENRE_WEIGHT, 3);
        expect(sum(weights)).toBeCloseTo(100, 3);
    });

    it("leave the initial weights when liking and unliking right after", async () => {
        const post = await givenWorld();
        await tx(db => LikeDAO.insert(db, "oscar", post));
        await tx(db => LikeDAO.delete(db, "oscar", post));
        expectWeights(await readWeights("oscar"), initial());
    });

    it("change the genre by 2 when wanting to go, and undo it when not", async () => {
        const concert = await givenWorld();
        await tx(db => WannaGoDAO.insert(db, "oscar", concert));
        expectWeights(await readWeights("oscar"), adjusted(initial(), "rock", 2));
        await tx(db => WannaGoDAO.delete(db, "oscar", concert));
        expectWeights(await readWeights("oscar"), initial());
    });

    it("change the genre by 3 when having been, whatever the rating, and undo it when not", async () => {
        const concert = await givenWorld();
        await tx(db => BeenDAO.insert(db, { username: "oscar", concert, rating: 1 }));
        expectWeights(await readWeights("oscar"), adjusted(initial(), "rock", 3));
        await tx(db => BeenDAO.delete(db, "oscar", concert));
        expectWeights(await readWeights("oscar"), initial());
    });

    it("don't change the weights when the rating of a been changes", async () => {
        const concert = await givenWorld();
        await tx(db => BeenDAO.insert(db, { username: "oscar", concert, rating: null }));
        const before = await readWeights("oscar");
        await testDb.admin.query(`UPDATE been SET rating = 5 WHERE username = 'oscar' AND concert = $1`, [concert]);
        expectWeights(await readWeights("oscar"), before);
    });

    it("change nothing for a post without genre", async () => {
        const post = await givenWorld(null);
        await tx(db => LikeDAO.insert(db, "oscar", post));
        await tx(db => WannaGoDAO.insert(db, "oscar", post));
        await tx(db => BeenDAO.insert(db, { username: "oscar", concert: post, rating: null }));
        expectWeights(await readWeights("oscar"), initial());
    });

    it("change nothing for a user without a genre map", async () => {
        const post = await givenWorld();
        await tx(db => LikeDAO.insert(db, "marco", post));
        expect(await tx(db => GenreAffinityDAO.findByUsername(db, "marco"))).toEqual([]);
    });

    it("leave the weights as they were when a liked post is deleted", async () => {
        const post = await givenWorld();
        await tx(db => LikeDAO.insert(db, "oscar", post));
        await tx(db => WannaGoDAO.insert(db, "oscar", post));
        const before = await readWeights("oscar");
        await tx(db => PostDAO.delete(db, post));
        expectWeights(await readWeights("oscar"), before);
    });

    it("keep every weight at 0 or more, summing 100, when unliking an old like after many others", async () => {
        const rock = await givenWorld();
        await tx(db => LikeDAO.insert(db, "oscar", rock));
        // 100 jazz posts liked after it, which shrink rock below the 1 that unliking subtracts
        await testDb.admin.query(
            `INSERT INTO posts (title, owner, genre) SELECT 'Jazz ' || i, 'hugo', 'jazz' FROM generate_series(1, 100) AS i`
        );
        await testDb.admin.query(`INSERT INTO likes (username, post) SELECT 'oscar', id FROM posts WHERE genre = 'jazz'`);
        await tx(db => LikeDAO.delete(db, "oscar", rock));

        const weights = await readWeights("oscar");
        for (const genre of GENRES) expect(weights[genre], genre).toBeGreaterThanOrEqual(0);
        expect(weights.rock).toBe(0);
        expect(sum(weights)).toBeCloseTo(100, 3);
    });

    it("let deleting the user delete its rows", async () => {
        const post = await givenWorld();
        await tx(db => LikeDAO.insert(db, "oscar", post));
        await tx(db => BeenDAO.insert(db, { username: "oscar", concert: post, rating: 4 }));
        expect(await tx(db => UserDAO.deleteByAuthId(db, OSCAR))).toBe(true);
        expect(await tx(db => GenreAffinityDAO.findByUsername(db, "oscar"))).toEqual([]);
    });
});
