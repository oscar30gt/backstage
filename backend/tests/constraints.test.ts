// Breaks the constraints of the tables through the DAOs, and checks the errors, cascades and rollbacks.
// The constraint is what rejects the row.
// Repeated rows throw a DuplicateError from the DAO; any other constraint error comes straight from the database.

import "./utils/preamble.ts";
import { describe, expect, it } from "vitest";
import { sequence } from "./utils/db.ts";
import { HUGO, MARCO, NEWCOMER } from "./utils/constants.ts";
import { Database } from "../src/lib/database.ts";
import { DAOError, DuplicateError } from "../src/lib/daoError.ts";
import { ArtistDAO } from "../src/tables/artists.ts";
import { BeenDAO } from "../src/tables/been.ts";
import { CommentDAO } from "../src/tables/comments.ts";
import { ConcertDAO, type ConcertVO } from "../src/tables/concerts.ts";
import { FollowingDAO } from "../src/tables/following.ts";
import { LikeDAO } from "../src/tables/likes.ts";
import { PostDAO, createPost, type PostVO } from "../src/tables/posts.ts";
import { ReportDAO } from "../src/tables/reports.ts";
import { UserDAO } from "../src/tables/users.ts";
import { VenueDAO } from "../src/tables/venues.ts";

/** PostgreSQL error codes (SQLSTATE) of the constraint violations */
const NOT_NULL_VIOLATION = "23502";
const FOREIGN_KEY_VIOLATION = "23503";
const CHECK_VIOLATION = "23514";

const hugo = { username: "hugo", name: "Hugo García Sánchez", profilePic: null, authId: HUGO };
const marco = { username: "marco", name: "Marco Benavides Rubia", profilePic: null, authId: MARCO };

const post: Omit<PostVO, "id"> = {
    title: "Hugo en directo", description: null, bannerPic: null,
    themeColor: "#ff0000", genre: "rock", ageRating: null, commentsEnabled: true, owner: "hugo",
};

const concert: Omit<ConcertVO, "id" | "post"> = {
    venue: null, startTime: new Date(2027, 0, 15, 21), endTime: null, minPrice: null, maxPrice: null, ticketsUrl: null,
};

const noTarget = { reporter: "marco", account: null, post: null, comment: null, concert: null, reason: null };

/**
 * Runs `work` in a transaction (rolled back afterwards) that starts from:
 * hugo (artist) and marco (fan), a post by hugo and a concert of it.
 */
function inScenario<T>(work: (db: Database, ids: { postId: number; concertId: number }) => Promise<T>): Promise<T> {
    return sequence(async db => {
        await UserDAO.insert(db, hugo);
        await UserDAO.insert(db, marco);
        await ArtistDAO.insert(db, { username: "hugo", biography: null, genres: [], city: null });
        const postId = await PostDAO.insert(db, post);
        const concertId = await ConcertDAO.insert(db, { ...concert, post: postId });
        return work(db, { postId, concertId });
    });
}

describe("foreign keys", () => {

    it("rejects a post of an artist that does not exist", async () => {
        await expect(inScenario(db => PostDAO.insert(db, { ...post, owner: "nobody" })))
            .rejects.toMatchObject({ code: FOREIGN_KEY_VIOLATION });
    });

    it("rejects a post of a user that is not an artist", async () => {
        await expect(inScenario(db => PostDAO.insert(db, { ...post, owner: "marco" })))
            .rejects.toMatchObject({ code: FOREIGN_KEY_VIOLATION });
    });

    it("rejects a concert of a post that does not exist", async () => {
        await expect(inScenario(db => ConcertDAO.insert(db, { ...concert, post: 999999 })))
            .rejects.toMatchObject({ code: FOREIGN_KEY_VIOLATION });
    });

    it("rejects a like on a post that does not exist", async () => {
        await expect(inScenario(db => LikeDAO.insert(db, { liker: "marco", liked: 999999 })))
            .rejects.toMatchObject({ code: FOREIGN_KEY_VIOLATION });
    });

    it("rejects following a user that is not an artist", async () => {
        await expect(inScenario(db => FollowingDAO.insert(db, { follower: "hugo", followed: "marco" })))
            .rejects.toMatchObject({ code: FOREIGN_KEY_VIOLATION });
    });

    it("rejects a reply to a comment that does not exist", async () => {
        await expect(inScenario((db, { postId }) =>
            CommentDAO.insert(db, { author: "marco", post: postId, content: "Hi", parent: 999999 })))
            .rejects.toMatchObject({ code: FOREIGN_KEY_VIOLATION });
    });
});

describe("check constraints", () => {

    it("rejects a user following themselves", async () => {
        await expect(inScenario(db => FollowingDAO.insert(db, { follower: "hugo", followed: "hugo" })))
            .rejects.toMatchObject({ code: CHECK_VIOLATION });
    });

    it("rejects a concert that ends before it starts", async () => {
        await expect(inScenario((db, { postId }) =>
            ConcertDAO.insert(db, { ...concert, post: postId, endTime: new Date(2027, 0, 15, 20) })))
            .rejects.toMatchObject({ code: CHECK_VIOLATION });
    });

    it("rejects usernames that are too short, too long or have other characters", async () => {
        for (const username of ["ab", "a".repeat(31), "Hugo2", "with space", "dot.ted", "ñandú", ""]) {
            await expect(inScenario(db => UserDAO.insert(db, { ...marco, username, authId: NEWCOMER })))
                .rejects.toMatchObject({ code: CHECK_VIOLATION, constraint: "users_username_format" });
        }
    });

    it("rejects a name longer than 50 characters", async () => {
        await expect(inScenario(db => UserDAO.updateByAuthId(db, HUGO, { name: "a".repeat(51) })))
            .rejects.toMatchObject({ code: CHECK_VIOLATION, constraint: "users_name_length" });
        expect(await inScenario(db => UserDAO.updateByAuthId(db, HUGO, { name: "a".repeat(50) }))).not.toBeNull();
    });

    it("rejects a profile picture longer than 2048 characters", async () => {
        await expect(inScenario(db => UserDAO.updateByAuthId(db, HUGO, { profilePic: "a".repeat(2049) })))
            .rejects.toMatchObject({ code: CHECK_VIOLATION, constraint: "users_profile_pic_length" });
    });

    it("rejects settings over 4 KB, even when they grow by merging", async () => {
        await expect(inScenario(async db => {
            await UserDAO.updateByAuthId(db, HUGO, { settings: { a: "x".repeat(2500) } });
            await UserDAO.updateByAuthId(db, HUGO, { settings: { b: "x".repeat(2500) } });
        })).rejects.toMatchObject({ code: CHECK_VIOLATION, constraint: "users_settings_size" });
    });

    it("rejects settings that are not an object", async () => {
        await expect(inScenario(db => UserDAO.insert(db, { ...marco, username: "other", authId: NEWCOMER, settings: 5 as unknown as {} })))
            .rejects.toMatchObject({ code: CHECK_VIOLATION, constraint: "users_settings_size" });
    });

    it("rejects a pending artist request without date", async () => {
        await expect(inScenario(db => UserDAO.setArtistRequest(db, "hugo", null, true)))
            .rejects.toMatchObject({ code: CHECK_VIOLATION, constraint: "users_artist_request_pending" });
    });

    it("rejects a rating outside 0-5", async () => {
        await expect(inScenario((db, { concertId }) =>
            BeenDAO.insert(db, { who: "marco", concert: concertId, rating: 6 })))
            .rejects.toMatchObject({ code: CHECK_VIOLATION });
    });

    it("rejects a report without target", async () => {
        await expect(inScenario(db => ReportDAO.insert(db, noTarget)))
            .rejects.toMatchObject({ code: CHECK_VIOLATION });
    });

    it("rejects a report with two targets", async () => {
        await expect(inScenario((db, { postId, concertId }) =>
            ReportDAO.insert(db, { ...noTarget, post: postId, concert: concertId })))
            .rejects.toMatchObject({ code: CHECK_VIOLATION });
    });

    it("rejects a user reporting themselves", async () => {
        await expect(inScenario(db => ReportDAO.insert(db, { ...noTarget, account: "marco" })))
            .rejects.toMatchObject({ code: CHECK_VIOLATION });
    });
});

describe("not null constraints", () => {

    it("rejects a post without title", async () => {
        await expect(inScenario(db => PostDAO.insert(db, { ...post, title: null as unknown as string })))
            .rejects.toMatchObject({ code: NOT_NULL_VIOLATION });
    });

    it("rejects emptying the name of a user", async () => {
        await expect(inScenario(db => UserDAO.updateByAuthId(db, HUGO, { name: null })))
            .rejects.toMatchObject({ code: NOT_NULL_VIOLATION, column: "name" });
    });

    it("rejects a comment without content", async () => {
        await expect(inScenario((db, { postId }) =>
            CommentDAO.insert(db, { author: "marco", post: postId, content: null as unknown as string, parent: null })))
            .rejects.toMatchObject({ code: NOT_NULL_VIOLATION });
    });
});

describe("duplicates", () => {

    it("rejects a repeated username", async () => {
        await expect(inScenario(db => UserDAO.insert(db, { ...marco, username: "hugo", profilePic: null, authId: NEWCOMER })))
            .rejects.toThrow(DuplicateError);
    });

    it("rejects a Supabase Auth account with two profiles", async () => {
        await expect(inScenario(db => UserDAO.insert(db, { ...marco, username: "other", profilePic: null, authId: HUGO })))
            .rejects.toThrow(DuplicateError);
    });

    it("rejects a second artist profile", async () => {
        await expect(inScenario(db => ArtistDAO.insert(db, { username: "hugo", biography: null, genres: [], city: null })))
            .rejects.toThrow(DuplicateError);
    });

    it("rejects liking a post twice", async () => {
        await expect(inScenario(async (db, { postId }) => {
            await LikeDAO.insert(db, { liker: "marco", liked: postId });
            await LikeDAO.insert(db, { liker: "marco", liked: postId });
        })).rejects.toThrow(DuplicateError);
    });

    it("rejects following an artist twice", async () => {
        await expect(inScenario(async db => {
            await FollowingDAO.insert(db, { follower: "marco", followed: "hugo" });
            await FollowingDAO.insert(db, { follower: "marco", followed: "hugo" });
        })).rejects.toThrow(DuplicateError);
    });

    it("rejects marking a concert as attended twice", async () => {
        await expect(inScenario(async (db, { concertId }) => {
            await BeenDAO.insert(db, { who: "marco", concert: concertId, rating: null });
            await BeenDAO.insert(db, { who: "marco", concert: concertId, rating: null });
        })).rejects.toThrow(DuplicateError);
    });

    it("rejects reporting the same thing twice", async () => {
        // The nulls of the other targets count as equal (UNIQUE NULLS NOT DISTINCT)
        await expect(inScenario(async (db, { postId }) => {
            await ReportDAO.insert(db, { ...noTarget, post: postId });
            await ReportDAO.insert(db, { ...noTarget, post: postId, reason: "again" });
        })).rejects.toThrow(DuplicateError);
    });

    it("says which user could not be created", async () => {
        await expect(inScenario(db => UserDAO.insert(db, hugo)))
            .rejects.toThrow(`Couldn't create user "hugo"`);
    });

    it("leaves the transaction usable", async () => {
        await inScenario(async db => {
            await expect(UserDAO.insert(db, hugo)).rejects.toThrow(DuplicateError);

            expect(await UserDAO.findByUsername(db, "hugo")).not.toBeNull();
        });
    });

    it("is the only error the DAOs raise: database errors keep their own type", async () => {
        await expect(inScenario(db => PostDAO.insert(db, { ...post, owner: "nobody" })))
            .rejects.not.toBeInstanceOf(DAOError);
    });
});

describe("cascades", () => {

    it("deleting a post deletes its concerts, comments, likes and reports", async () => {
        await inScenario(async (db, { postId, concertId }) => {
            await CommentDAO.insert(db, { author: "marco", post: postId, content: "Hi", parent: null });
            await LikeDAO.insert(db, { liker: "marco", liked: postId });
            await ReportDAO.insert(db, { ...noTarget, post: postId });
            await ReportDAO.insert(db, { ...noTarget, concert: concertId });

            expect(await PostDAO.delete(db, postId)).toBe(true);

            expect(await ConcertDAO.findByPost(db, postId, true)).toEqual([]);
            expect(await CommentDAO.findByPost(db, postId, true)).toEqual([]);
            expect(await LikeDAO.findByPost(db, postId, true)).toEqual([]);
            expect(await ReportDAO.findAll(db, true)).toEqual([]);
        });
    });

    it("deleting a user deletes their artist profile, posts and follows", async () => {
        await inScenario(async (db, { postId }) => {
            await FollowingDAO.insert(db, { follower: "marco", followed: "hugo" });

            expect(await UserDAO.deleteByAuthId(db, HUGO)).toBe(true);

            expect(await ArtistDAO.findByUsername(db, "hugo", true)).toBeNull();
            expect(await PostDAO.findById(db, postId, true)).toBeNull();
            expect(await FollowingDAO.findByFollower(db, "marco", true)).toEqual([]);
        });
    });

    it("deleting a venue keeps its concerts", async () => {
        await inScenario(async (db, { postId }) => {
            const venueId = await VenueDAO.insert(db, { name: "Sala del Ebro", coordinates: { latitude: 41.6488, longitude: -0.8891 } });
            const concertId = await ConcertDAO.insert(db, { ...concert, post: postId, venue: venueId });

            expect(await VenueDAO.delete(db, venueId)).toBe(true);

            expect((await ConcertDAO.findById(db, concertId, true))?.venue).toBeNull();
        });
    });
});

describe("services", () => {

    it("rejects registering a username that is taken", async () => {
        await expect(inScenario(db => UserDAO.insert(db, { ...marco, username: "hugo", profilePic: null, authId: NEWCOMER })))
            .rejects.toThrow(DuplicateError);
    });

    it("rejects a post that mentions a user that is not an artist", async () => {
        await expect(inScenario(db => createPost(db, post, [concert], ["marco"])))
            .rejects.toMatchObject({ code: FOREIGN_KEY_VIOLATION });
    });

    it("rejects a post that mentions the same artist twice", async () => {
        await expect(inScenario(async db => {
            await UserDAO.insert(db, { ...marco, username: "ana", profilePic: null, authId: NEWCOMER });
            await ArtistDAO.insert(db, { username: "ana", biography: null, genres: [], city: null });
            await createPost(db, post, [concert], ["ana", "ana"]);
        })).rejects.toThrow(DuplicateError);
    });
});

describe("transactions", () => {

    // Database.transaction is used on purpose: sequence() always rolls back, and here the rollback is caused by an error
    it("rolls back everything when a later statement fails", async () => {
        await expect(Database.transaction(async db => {
            await UserDAO.insert(db,
                { username: "newbie", name: "New User", profilePic: null, authId: NEWCOMER, settings: {}, artistRequestDate: null, artistRequestStatus: false, isAdmin: false, banned: false });
            throw new Error("something went wrong after registering");
        })).rejects.toThrow("something went wrong after registering");

        expect(await Database.transaction(db => UserDAO.findByUsername(db, "newbie"))).toBeNull();
    });
});
