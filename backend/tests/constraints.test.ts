// Area 4: database constraints and error handling (negative tests).
// Breaks every kind of constraint of ddl.sql (foreign key, check, unique, not null) through
// the DAOs, and checks the error raised, the cascades and that failed transactions are rolled back.
//
// RLS is turned off, so the constraint is what rejects the row and not a policy. A failed
// statement aborts its transaction, so each failure is its own sequence, already rolled back.

import "./utils/preamble.ts";
import { describe, expect, it } from "vitest";
import { sequence, setRLS } from "./utils/db.ts";
import { HUGO, MARCO, NEWCOMER } from "./utils/constants.ts";
import { DAOError, Database } from "../src/database.ts";
import { ArtistDAO } from "../src/tables/artists.ts";
import { BeenDAO } from "../src/tables/been.ts";
import { CommentDAO } from "../src/tables/comments.ts";
import { ConcertDAO, type ConcertVO } from "../src/tables/concerts.ts";
import { FollowingDAO } from "../src/tables/following.ts";
import { LikeDAO } from "../src/tables/likes.ts";
import { PostDAO, type PostVO } from "../src/tables/posts.ts";
import { ReportDAO } from "../src/tables/reports.ts";
import { UserDAO } from "../src/tables/users.ts";
import { VenueDAO } from "../src/tables/venues.ts";
import { RegistrationService } from "../src/services/registrationService.ts";

/** PostgreSQL error codes (SQLSTATE) of the constraint violations */
const NOT_NULL_VIOLATION = "23502";
const FOREIGN_KEY_VIOLATION = "23503";
const UNIQUE_VIOLATION = "23505";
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

/** What the tests start from: hugo (artist) and marco (fan), a post by hugo and a concert of it */
async function scenario(db: Database): Promise<{ postId: number; concertId: number }> {
    await setRLS(db, false);
    await UserDAO.insert(db, hugo);
    await UserDAO.insert(db, marco);
    await ArtistDAO.insert(db, { username: "hugo", biography: null, genres: [], city: null });
    const postId = await PostDAO.insert(db, post);
    const concertId = await ConcertDAO.insert(db, { ...concert, post: postId });
    return { postId, concertId };
}

/** Runs `work` on the scenario and expects the database to reject it with the given SQLSTATE */
function expectViolation(code: string, work: (db: Database, ids: { postId: number; concertId: number }) => Promise<unknown>) {
    return expect(sequence(async db => work(db, await scenario(db)))).rejects.toMatchObject({ code });
}

describe("foreign keys", () => {

    it("rejects a post of an artist that does not exist", async () => {
        const error = await sequence(async db => {
            await scenario(db);
            await PostDAO.insert(db, { ...post, owner: "nobody" });
        }).catch((e: unknown) => e);

        expect(error).toBeInstanceOf(DAOError);
        expect(error).toMatchObject({
            code: FOREIGN_KEY_VIOLATION,
            cause: expect.anything(),
        });
    });

    it("rejects a post of a user that is not an artist", async () => {
        await expectViolation(FOREIGN_KEY_VIOLATION, db => PostDAO.insert(db, { ...post, owner: "marco" }));
    });

    it("rejects a concert of a post that does not exist", async () => {
        await expectViolation(FOREIGN_KEY_VIOLATION, db => ConcertDAO.insert(db, { ...concert, post: 999999 }));
    });

    it("rejects a like on a post that does not exist", async () => {
        await expectViolation(FOREIGN_KEY_VIOLATION, db => LikeDAO.insert(db, { liker: "marco", liked: 999999 }));
    });

    it("rejects following a user that is not an artist", async () => {
        await expectViolation(FOREIGN_KEY_VIOLATION, db => FollowingDAO.insert(db, { follower: "hugo", followed: "marco" }));
    });

    it("rejects a reply to a comment that does not exist", async () => {
        await expectViolation(FOREIGN_KEY_VIOLATION, (db, { postId }) =>
            CommentDAO.insert(db, { author: "marco", post: postId, content: "Hi", parent: 999999 }));
    });
});

describe("check constraints", () => {

    it("rejects a user following themselves", async () => {
        await expectViolation(CHECK_VIOLATION, db => FollowingDAO.insert(db, { follower: "hugo", followed: "hugo" }));
    });

    it("rejects a concert that ends before it starts", async () => {
        await expectViolation(CHECK_VIOLATION, (db, { postId }) =>
            ConcertDAO.insert(db, { ...concert, post: postId, endTime: new Date(2027, 0, 15, 20) }));
    });

    it("rejects a rating outside 0-5", async () => {
        await expectViolation(CHECK_VIOLATION, (db, { concertId }) =>
            BeenDAO.insert(db, { who: "marco", concert: concertId, rating: 6 }));
    });

    it("rejects a report without target", async () => {
        await expectViolation(CHECK_VIOLATION, db => ReportDAO.insert(db, noTarget));
    });

    it("rejects a report with two targets", async () => {
        await expectViolation(CHECK_VIOLATION, (db, { postId, concertId }) =>
            ReportDAO.insert(db, { ...noTarget, post: postId, concert: concertId }));
    });

    it("rejects a user reporting themselves", async () => {
        await expectViolation(CHECK_VIOLATION, db => ReportDAO.insert(db, { ...noTarget, account: "marco" }));
    });
});

describe("unique constraints and primary keys", () => {

    it("rejects a repeated username", async () => {
        await expectViolation(UNIQUE_VIOLATION, db =>
            UserDAO.insert(db, { ...marco, authId: NEWCOMER, username: "hugo" }));
    });

    it("rejects a Supabase Auth account with two profiles", async () => {
        await expectViolation(UNIQUE_VIOLATION, db => UserDAO.insert(db, { ...marco, username: "other", authId: HUGO }));
    });

    it("rejects liking a post twice", async () => {
        await expectViolation(UNIQUE_VIOLATION, async (db, { postId }) => {
            await LikeDAO.insert(db, { liker: "marco", liked: postId });
            await LikeDAO.insert(db, { liker: "marco", liked: postId });
        });
    });

    it("rejects reporting the same thing twice", async () => {
        // The nulls of the other targets count as equal (UNIQUE NULLS NOT DISTINCT)
        await expectViolation(UNIQUE_VIOLATION, async (db, { postId }) => {
            await ReportDAO.insert(db, { ...noTarget, post: postId });
            await ReportDAO.insert(db, { ...noTarget, post: postId, reason: "again" });
        });
    });
});

describe("not null constraints", () => {

    it("rejects a post without title", async () => {
        await expectViolation(NOT_NULL_VIOLATION, db =>
            PostDAO.insert(db, { ...post, title: null as unknown as string }));
    });

    it("rejects a comment without content", async () => {
        await expectViolation(NOT_NULL_VIOLATION, (db, { postId }) =>
            CommentDAO.insert(db, { author: "marco", post: postId, content: null as unknown as string, parent: null }));
    });
});

describe("cascades", () => {

    it("deleting a post deletes its concerts, comments, likes and reports", async () => {
        await sequence(async db => {
            const { postId, concertId } = await scenario(db);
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
        await sequence(async db => {
            const { postId } = await scenario(db);
            await FollowingDAO.insert(db, { follower: "marco", followed: "hugo" });

            expect(await UserDAO.delete(db, "hugo")).toBe(true);

            expect(await ArtistDAO.findByUsername(db, "hugo", true)).toBeNull();
            expect(await PostDAO.findById(db, postId, true)).toBeNull();
            expect(await FollowingDAO.findByFollower(db, "marco", true)).toEqual([]);
        });
    });

    it("deleting a venue keeps its concerts", async () => {
        await sequence(async db => {
            const { postId } = await scenario(db);
            const venueId = await VenueDAO.insert(db, { name: "Sala del Ebro", coordinates: { latitude: 41.6488, longitude: -0.8891 } });
            const concertId = await ConcertDAO.insert(db, { ...concert, post: postId, venue: venueId });

            expect(await VenueDAO.delete(db, venueId)).toBe(true);

            expect((await ConcertDAO.findById(db, concertId, true))?.venue).toBeNull();
        });
    });
});

describe("transactions", () => {

    it("rolls back everything when a later statement fails", async () => {
        const failed = Database.asUser(NEWCOMER, async db => {
            await RegistrationService.register(db,
                { username: "newbie", name: "New User", profilePic: null, authId: NEWCOMER });
            expect(await UserDAO.findByUsername(db, "newbie")).not.toBeNull();
            throw new Error("something went wrong after registering");
        });
        await expect(failed).rejects.toThrow("something went wrong after registering");

        // The user was not saved, and the connection is still usable
        expect(await Database.asAnonymous(db => UserDAO.findByUsername(db, "newbie"))).toBeNull();
    });

    it("keeps the original database error, with its code", async () => {
        const error = await sequence(async db => {
            await scenario(db);
            await UserDAO.insert(db, hugo);
        }).catch((e: unknown) => e);

        expect(error).toMatchObject({ code: UNIQUE_VIOLATION, constraint: "users_pkey" });
    });
});
