// Area 2: no errors are produced.
// Calls every DAO and service method against the seed data, as a user allowed to do it,
// and checks the result. Any SQL error (bad column, wrong type...) fails the test.
// Every test is rolled back, so the seed data is always the same.

import { beforeAll, describe, expect, it } from "vitest";
import { asAnonymous, asUser } from "./utils/db.ts";
import { HUGO, MARCO, NEWCOMER, OSCAR } from "./utils/constants.ts";
import { ArtistDAO } from "../src/tables/artists.ts";
import { BeenDAO } from "../src/tables/been.ts";
import { CommentDAO } from "../src/tables/comments.ts";
import { ConcertDAO, type ConcertVO } from "../src/tables/concerts.ts";
import { FollowingDAO } from "../src/tables/following.ts";
import { LikeDAO } from "../src/tables/likes.ts";
import { ModerationDAO } from "../src/tables/moderation.ts";
import { PostMentionDAO } from "../src/tables/post_mentions.ts";
import { PostDAO, type PostVO } from "../src/tables/posts.ts";
import { ReportDAO } from "../src/tables/reports.ts";
import { SettingsDAO } from "../src/tables/settings.ts";
import { UserDAO } from "../src/tables/users.ts";
import { VenueDAO } from "../src/tables/venues.ts";
import { WannaGoDAO } from "../src/tables/wanna_go.ts";
import { PostService } from "../src/services/postService.ts";
import { RegistrationService } from "../src/services/registrationService.ts";

// Seed posts and concerts. Ids are generated, so they are looked up by title.
let live: PostVO;           // "Hugo en directo": one concert
let tour: PostVO;           // "Gira de otoño": two concerts, mentions marco
let liveConcert: ConcertVO;
let tourConcerts: ConcertVO[];

beforeAll(async () => {
    await asAnonymous(async db => {
        const posts = await PostDAO.findAll(db);
        live = posts.find(p => p.title === "Hugo en directo")!;
        tour = posts.find(p => p.title === "Gira de otoño")!;
        [liveConcert] = await ConcertDAO.findByPost(db, live.id);
        tourConcerts = await ConcertDAO.findByPost(db, tour.id);
    });
});

/** Sorted values of a field, to compare lists whose order is not fixed */
const sorted = <T, K extends keyof T>(rows: T[], key: K): T[K][] => rows.map(r => r[key]).sort();

describe("UserDAO", () => {

    it("finds a user, with every column mapped", async () => {
        const user = await asAnonymous(db => UserDAO.findByUsername(db, "hugo"));
        expect(user).toEqual({ username: "hugo", name: "Hugo García Sánchez", profilePic: null, authId: HUGO });
    });

    it("returns null for a missing user", async () => {
        expect(await asAnonymous(db => UserDAO.findByUsername(db, "nobody"))).toBeNull();
    });

    it("lists all users sorted by username", async () => {
        const users = await asAnonymous(db => UserDAO.findAll(db));
        expect(users.map(u => u.username)).toEqual(["hugo", "marco", "oscar"]);
    });

    it("inserts, updates and deletes a user", async () => {
        await asUser(NEWCOMER, async db => {
            const vo = { username: "newbie", name: "New User", profilePic: null, authId: NEWCOMER };
            await UserDAO.insert(db, vo);
            expect(await UserDAO.findByUsername(db, "newbie")).toEqual(vo);

            expect(await UserDAO.update(db, { ...vo, name: "Renamed", profilePic: "https://pic" })).toBe(true);
            expect(await UserDAO.findByUsername(db, "newbie"))
                .toEqual({ ...vo, name: "Renamed", profilePic: "https://pic" });

            expect(await UserDAO.delete(db, "newbie")).toBe(true);
            expect(await UserDAO.findByUsername(db, "newbie")).toBeNull();
        });
    });
});

describe("SettingsDAO and RegistrationService", () => {

    it("finds the settings of a user", async () => {
        expect(await asUser(HUGO, db => SettingsDAO.findByOwner(db, "hugo"))).toEqual({ owner: "hugo" });
    });

    it("registers a user together with its settings", async () => {
        await asUser(NEWCOMER, async db => {
            await RegistrationService.register(db,
                { username: "newbie", name: "New User", profilePic: null, authId: NEWCOMER });
            expect(await UserDAO.findByUsername(db, "newbie")).not.toBeNull();
            expect(await SettingsDAO.findByOwner(db, "newbie")).toEqual({ owner: "newbie" });
        });
    });

    it("inserts and deletes settings", async () => {
        await asUser(NEWCOMER, async db => {
            await UserDAO.insert(db, { username: "newbie", name: "New User", profilePic: null, authId: NEWCOMER });
            await SettingsDAO.insert(db, { owner: "newbie" });
            expect(await SettingsDAO.findByOwner(db, "newbie")).toEqual({ owner: "newbie" });
            // There is no DELETE policy: settings are deleted together with their user
            expect(await SettingsDAO.delete(db, "newbie")).toBe(false);
        });
    });
});

describe("ModerationDAO", () => {

    it("finds the moderation flags of a user", async () => {
        await asAnonymous(async db => {
            expect(await ModerationDAO.findByUsername(db, "oscar"))
                .toEqual({ username: "oscar", isAdmin: true, banned: false });
            expect(await ModerationDAO.findByUsername(db, "hugo")).toBeNull();
        });
    });

    it("lists all rows, admins and banned users", async () => {
        await asAnonymous(async db => {
            expect(sorted(await ModerationDAO.findAll(db), "username")).toEqual(["oscar"]);
            expect(sorted(await ModerationDAO.findAdmins(db), "username")).toEqual(["oscar"]);
            expect(await ModerationDAO.findBanned(db)).toEqual([]);
        });
    });

    it("checks whether a user is admin or banned", async () => {
        await asAnonymous(async db => {
            expect(await ModerationDAO.isAdmin(db, "oscar")).toBe(true);
            expect(await ModerationDAO.isAdmin(db, "hugo")).toBe(false);
            expect(await ModerationDAO.isBanned(db, "oscar")).toBe(false);
            expect(await ModerationDAO.isBanned(db, "nobody")).toBe(false);
        });
    });

    it("bans and makes admin with setBanned and setAdmin, with or without a row", async () => {
        await asUser(OSCAR, async db => {
            await ModerationDAO.setBanned(db, "hugo", true);
            expect(await ModerationDAO.findByUsername(db, "hugo"))
                .toEqual({ username: "hugo", isAdmin: false, banned: true });

            // Updates the existing row, keeping banned
            await ModerationDAO.setAdmin(db, "hugo", true);
            expect(await ModerationDAO.findByUsername(db, "hugo"))
                .toEqual({ username: "hugo", isAdmin: true, banned: true });
            expect(sorted(await ModerationDAO.findBanned(db), "username")).toEqual(["hugo"]);
        });
    });

    it("inserts, updates and deletes a row", async () => {
        await asUser(OSCAR, async db => {
            await ModerationDAO.insert(db, { username: "marco", isAdmin: false, banned: true });
            expect(await ModerationDAO.isBanned(db, "marco")).toBe(true);

            expect(await ModerationDAO.update(db, { username: "marco", isAdmin: true, banned: false })).toBe(true);
            expect(await ModerationDAO.isAdmin(db, "marco")).toBe(true);
            expect(await ModerationDAO.update(db, { username: "hugo", isAdmin: true, banned: false })).toBe(false);

            expect(await ModerationDAO.delete(db, "marco")).toBe(true);
            expect(await ModerationDAO.findByUsername(db, "marco")).toBeNull();
        });
    });
});

describe("ArtistDAO", () => {

    it("finds an artist, with every column mapped", async () => {
        await asAnonymous(async db => {
            expect(await ArtistDAO.findByUsername(db, "hugo")).toEqual({
                username: "hugo", biography: "Indie rock from Zaragoza.", genres: ["indie", "rock"], city: "Zaragoza",
            });
            expect(await ArtistDAO.findByUsername(db, "marco"))
                .toEqual({ username: "marco", biography: null, genres: [], city: "Huesca" });
            expect(await ArtistDAO.findByUsername(db, "oscar")).toBeNull();
        });
    });

    it("lists all artists sorted by username", async () => {
        const artists = await asAnonymous(db => ArtistDAO.findAll(db));
        expect(artists.map(a => a.username)).toEqual(["hugo", "marco"]);
    });

    it("inserts, updates and deletes an artist", async () => {
        await asUser(OSCAR, async db => {
            const vo = { username: "oscar", biography: null, genres: ["jazz"], city: null };
            await ArtistDAO.insert(db, vo);
            expect(await ArtistDAO.findByUsername(db, "oscar")).toEqual(vo);

            expect(await ArtistDAO.update(db, { ...vo, city: "Teruel" })).toBe(true);
            expect((await ArtistDAO.findByUsername(db, "oscar"))!.city).toBe("Teruel");

            expect(await ArtistDAO.delete(db, "oscar")).toBe(true);
            // The user is kept
            expect(await UserDAO.findByUsername(db, "oscar")).not.toBeNull();
        });
    });
});

describe("FollowingDAO", () => {

    it("lists the artists a user follows and the followers of an artist", async () => {
        await asAnonymous(async db => {
            const follows = await FollowingDAO.findByFollower(db, "oscar");
            expect(follows).toEqual([{ follower: "oscar", followed: "hugo", date: expect.any(Date) }]);
            expect(sorted(await FollowingDAO.findByFollowed(db, "hugo"), "follower")).toEqual(["marco", "oscar"]);
        });
    });

    it("checks whether a user follows an artist", async () => {
        await asAnonymous(async db => {
            expect(await FollowingDAO.exists(db, "oscar", "hugo")).toBe(true);
            expect(await FollowingDAO.exists(db, "oscar", "marco")).toBe(false);
        });
    });

    it("follows and unfollows an artist", async () => {
        await asUser(OSCAR, async db => {
            const date = new Date("2026-01-01T10:00:00Z");
            await FollowingDAO.insert(db, { follower: "oscar", followed: "marco", date });
            expect(await FollowingDAO.findByFollowed(db, "marco"))
                .toEqual([{ follower: "oscar", followed: "marco", date }]);

            expect(await FollowingDAO.delete(db, "oscar", "marco")).toBe(true);
            expect(await FollowingDAO.exists(db, "oscar", "marco")).toBe(false);
        });
    });
});

describe("PostDAO and PostService", () => {

    it("finds a post, with every column mapped", async () => {
        expect(await asAnonymous(db => PostDAO.findById(db, live.id))).toEqual({
            id: live.id, title: "Hugo en directo", description: "Presenting the new album live.",
            bannerPic: null, themeColor: "#000000", genre: "rock", ageRating: 18,
            commentsEnabled: true, owner: "hugo",
        });
        expect(typeof live.id).toBe("number");
    });

    it("lists posts newest first", async () => {
        await asAnonymous(async db => {
            expect((await PostDAO.findAll(db)).map(p => p.id)).toEqual([tour.id, live.id]);
            expect((await PostDAO.findByOwner(db, "hugo")).map(p => p.id)).toEqual([tour.id, live.id]);
            expect(await PostDAO.findByOwner(db, "marco")).toEqual([]);
        });
    });

    it("finds posts by artist (owner or mentioned) and by genre", async () => {
        await asAnonymous(async db => {
            expect((await PostDAO.findByArtist(db, "hugo")).map(p => p.id)).toEqual([tour.id, live.id]);
            expect((await PostDAO.findByArtist(db, "marco")).map(p => p.id)).toEqual([tour.id]);
            expect((await PostDAO.findByGenre(db, "rock")).map(p => p.id)).toEqual([live.id]);
        });
    });

    it("tells singles from tours", async () => {
        await asAnonymous(async db => {
            expect((await PostDAO.findSingle(db)).map(p => p.id)).toEqual([live.id]);
            expect((await PostDAO.findTours(db)).map(p => p.id)).toEqual([tour.id]);
        });
    });

    it("inserts, updates and deletes a post", async () => {
        await asUser(MARCO, async db => {
            const vo = {
                title: "Marco solo", description: null, bannerPic: null, themeColor: "#123456",
                genre: "pop", ageRating: null, commentsEnabled: false, owner: "marco",
            };
            const id = await PostDAO.insert(db, vo);
            expect(await PostDAO.findById(db, id)).toEqual({ id, ...vo });

            expect(await PostDAO.update(db, { id, ...vo, title: "Marco live" })).toBe(true);
            expect((await PostDAO.findById(db, id))!.title).toBe("Marco live");

            expect(await PostDAO.delete(db, id)).toBe(true);
            expect(await PostDAO.findById(db, id)).toBeNull();
        });
    });

    it("creates a post with its mentions", async () => {
        await asUser(HUGO, async db => {
            const id = await PostService.createWithMentions(db, {
                title: "Hugo & Marco", description: null, bannerPic: null, themeColor: "#000000",
                genre: null, ageRating: null, commentsEnabled: true, owner: "hugo",
            }, ["marco"]);
            expect(await PostMentionDAO.findByPost(db, id)).toEqual([{ post: id, mentioned: "marco" }]);
        });
    });
});

describe("VenueDAO", () => {

    it("finds a venue, with its coordinates", async () => {
        await asAnonymous(async db => {
            const venue = await VenueDAO.findById(db, liveConcert.venue!);
            expect(venue).toEqual({ id: liveConcert.venue, name: "Sala del Ebro", coordinates: expect.any(Object) });
            expect(venue!.coordinates.latitude).toBeCloseTo(41.6488, 4);
            expect(venue!.coordinates.longitude).toBeCloseTo(-0.8891, 4);
        });
    });

    it("lists all venues sorted by name", async () => {
        const venues = await asAnonymous(db => VenueDAO.findAll(db));
        expect(venues.map(v => v.name)).toEqual(["Auditorio Alto", "Sala del Ebro"]);
    });

    it("inserts a venue", async () => {
        await asUser(MARCO, async db => {
            const id = await VenueDAO.insert(db, { name: "Plaza", coordinates: { latitude: 40.5, longitude: -3.7 } });
            const venue = await VenueDAO.findById(db, id);
            expect(venue!.coordinates.latitude).toBeCloseTo(40.5);
            expect(venue!.coordinates.longitude).toBeCloseTo(-3.7);
        });
    });
});

describe("ConcertDAO", () => {

    it("finds a concert, with every column mapped", async () => {
        const concert = await asAnonymous(db => ConcertDAO.findById(db, liveConcert.id));
        expect(concert).toEqual({
            id: liveConcert.id, post: live.id, venue: expect.any(Number),
            startTime: expect.any(Date), endTime: expect.any(Date),
            minPrice: 10, maxPrice: 25, ticketsUrl: null,
        });
    });

    it("lists concerts sorted by start time", async () => {
        await asAnonymous(async db => {
            const all = await ConcertDAO.findAll(db);
            expect(all.map(c => c.id)).toEqual([liveConcert.id, ...tourConcerts.map(c => c.id)]);
            expect(tourConcerts).toHaveLength(2);
            expect(tourConcerts[0].startTime.getTime()).toBeLessThan(tourConcerts[1].startTime.getTime());
            expect(tourConcerts[1].venue).toBeNull();
        });
    });

    it("inserts, updates and deletes a concert", async () => {
        await asUser(HUGO, async db => {
            const vo = {
                post: tour.id, venue: null, startTime: new Date(2027, 4, 1, 21, 0), endTime: null,
                minPrice: null, maxPrice: null, ticketsUrl: "https://tickets",
            };
            const id = await ConcertDAO.insert(db, vo);
            expect(await ConcertDAO.findById(db, id)).toEqual({ id, ...vo });

            expect(await ConcertDAO.update(db, { id, ...vo, minPrice: 5, maxPrice: 9 })).toBe(true);
            expect((await ConcertDAO.findById(db, id))!.maxPrice).toBe(9);

            expect(await ConcertDAO.delete(db, id)).toBe(true);
            expect(await ConcertDAO.findById(db, id)).toBeNull();
        });
    });
});

describe("LikeDAO", () => {

    it("lists the likes of a post and of a user", async () => {
        await asAnonymous(async db => {
            expect(await LikeDAO.findByPost(db, live.id))
                .toEqual([{ liker: "oscar", liked: live.id, date: expect.any(Date) }]);
            expect(sorted(await LikeDAO.findByLiker(db, "oscar"), "liked")).toEqual([live.id, tour.id].sort());
        });
    });

    it("counts likes and checks whether a user likes a post", async () => {
        await asAnonymous(async db => {
            expect(await LikeDAO.countByPost(db, live.id)).toBe(1);
            expect(await LikeDAO.exists(db, "oscar", live.id)).toBe(true);
            expect(await LikeDAO.exists(db, "marco", live.id)).toBe(false);
        });
    });

    it("likes and unlikes a post", async () => {
        await asUser(MARCO, async db => {
            await LikeDAO.insert(db, { liker: "marco", liked: live.id });
            expect(await LikeDAO.countByPost(db, live.id)).toBe(2);
            expect(await LikeDAO.delete(db, "marco", live.id)).toBe(true);
            expect(await LikeDAO.exists(db, "marco", live.id)).toBe(false);
        });
    });
});

describe("CommentDAO", () => {

    it("lists the comments of a post and the replies to a comment", async () => {
        await asAnonymous(async db => {
            const comments = await CommentDAO.findByPost(db, live.id);
            expect(sorted(comments, "content")).toEqual(["See you there!", "Thanks!"]);

            const root = comments.find(c => c.parent === null)!;
            expect(root).toEqual({
                id: expect.any(Number), author: "oscar", post: live.id,
                date: expect.any(Date), content: "See you there!", parent: null,
            });
            expect(await CommentDAO.findById(db, root.id)).toEqual(root);

            const replies = await CommentDAO.findReplies(db, root.id);
            expect(replies.map(c => [c.author, c.content])).toEqual([["hugo", "Thanks!"]]);
        });
    });

    it("inserts, updates and deletes a comment", async () => {
        await asUser(MARCO, async db => {
            const id = await CommentDAO.insert(db, { author: "marco", post: live.id, content: "Hi", parent: null });
            expect((await CommentDAO.findById(db, id))!.content).toBe("Hi");

            expect(await CommentDAO.updateContent(db, id, "Hello")).toBe(true);
            expect((await CommentDAO.findById(db, id))!.content).toBe("Hello");

            expect(await CommentDAO.delete(db, id)).toBe(true);
            expect(await CommentDAO.findById(db, id)).toBeNull();
        });
    });
});

describe("PostMentionDAO", () => {

    it("lists the mentions of a post and of an artist", async () => {
        await asAnonymous(async db => {
            expect(await PostMentionDAO.findByPost(db, tour.id)).toEqual([{ post: tour.id, mentioned: "marco" }]);
            expect(await PostMentionDAO.findByMentioned(db, "marco")).toEqual([{ post: tour.id, mentioned: "marco" }]);
        });
    });

    it("mentions and unmentions an artist", async () => {
        await asUser(HUGO, async db => {
            await PostMentionDAO.insert(db, { post: live.id, mentioned: "marco" });
            expect(await PostMentionDAO.findByPost(db, live.id)).toEqual([{ post: live.id, mentioned: "marco" }]);
            expect(await PostMentionDAO.delete(db, live.id, "marco")).toBe(true);
        });
    });
});

describe("BeenDAO", () => {

    it("lists the concerts of a user and the attendees of a concert", async () => {
        await asAnonymous(async db => {
            const expected = [{ who: "oscar", concert: liveConcert.id, rating: 5 }];
            expect(await BeenDAO.findByUser(db, "oscar")).toEqual(expected);
            expect(await BeenDAO.findByConcert(db, liveConcert.id)).toEqual(expected);
        });
    });

    it("marks, rates and unmarks a concert", async () => {
        await asUser(MARCO, async db => {
            await BeenDAO.insert(db, { who: "marco", concert: liveConcert.id, rating: null });
            expect(await BeenDAO.updateRating(db, "marco", liveConcert.id, 3)).toBe(true);
            expect(await BeenDAO.findByUser(db, "marco")).toEqual([{ who: "marco", concert: liveConcert.id, rating: 3 }]);
            expect(await BeenDAO.delete(db, "marco", liveConcert.id)).toBe(true);
        });
    });
});

describe("WannaGoDAO", () => {

    it("lists the concerts of a user and the users of a concert", async () => {
        await asAnonymous(async db => {
            expect(sorted(await WannaGoDAO.findByUser(db, "oscar"), "concert"))
                .toEqual(tourConcerts.map(c => c.id).sort());
            expect(await WannaGoDAO.findByConcert(db, tourConcerts[0].id))
                .toEqual([{ who: "oscar", concert: tourConcerts[0].id, date: expect.any(Date) }]);
            expect(await WannaGoDAO.exists(db, "oscar", tourConcerts[0].id)).toBe(true);
            expect(await WannaGoDAO.exists(db, "oscar", liveConcert.id)).toBe(false);
        });
    });

    it("marks and unmarks a concert", async () => {
        await asUser(MARCO, async db => {
            await WannaGoDAO.insert(db, { who: "marco", concert: liveConcert.id });
            expect(await WannaGoDAO.exists(db, "marco", liveConcert.id)).toBe(true);
            expect(await WannaGoDAO.delete(db, "marco", liveConcert.id)).toBe(true);
        });
    });
});

describe("ReportDAO", () => {

    it("inserts, finds and deletes reports of every kind", async () => {
        await asUser(MARCO, async db => {
            const none = { account: null, post: null, comment: null, concert: null };
            const [comment] = await CommentDAO.findByPost(db, live.id);

            const onAccount = await ReportDAO.insert(db, { ...none, reporter: "marco", account: "hugo", reason: "spam" });
            const onPost = await ReportDAO.insert(db, { ...none, reporter: "marco", post: live.id, reason: null });
            const onComment = await ReportDAO.insert(db, { ...none, reporter: "marco", comment: comment.id, reason: null });
            const onConcert = await ReportDAO.insert(db, { ...none, reporter: "marco", concert: liveConcert.id, reason: null });

            expect(await ReportDAO.findById(db, onAccount)).toEqual({
                id: onAccount, reporter: "marco", account: "hugo", post: null, comment: null, concert: null,
                reason: "spam", date: expect.any(Date),
            });
            expect((await ReportDAO.findByAccount(db, "hugo")).map(r => r.id)).toEqual([onAccount]);
            expect((await ReportDAO.findByPost(db, live.id)).map(r => r.id)).toEqual([onPost]);
            expect((await ReportDAO.findByComment(db, comment.id)).map(r => r.id)).toEqual([onComment]);
            expect((await ReportDAO.findByConcert(db, liveConcert.id)).map(r => r.id)).toEqual([onConcert]);
            expect(await ReportDAO.findByReporter(db, "marco")).toHaveLength(4);
            expect(await ReportDAO.findAll(db)).toHaveLength(4);

            expect(await ReportDAO.delete(db, onPost)).toBe(true);
            expect(await ReportDAO.findById(db, onPost)).toBeNull();
        });
    });
});

describe("includeBanned", () => {

    it("hides a banned artist and everything about their posts", async () => {
        await asUser(OSCAR, async db => {
            await ModerationDAO.setBanned(db, "hugo", true);

            // Hidden by default...
            expect(sorted(await UserDAO.findAll(db), "username")).toEqual(["marco", "oscar"]);
            expect(await UserDAO.findByUsername(db, "hugo")).toBeNull();
            expect(sorted(await ArtistDAO.findAll(db), "username")).toEqual(["marco"]);
            expect(await ArtistDAO.findByUsername(db, "hugo")).toBeNull();
            expect(await FollowingDAO.findByFollowed(db, "hugo")).toEqual([]);
            expect(await FollowingDAO.exists(db, "oscar", "hugo")).toBe(false);
            expect(await PostDAO.findAll(db)).toEqual([]);
            expect(await PostDAO.findById(db, live.id)).toBeNull();
            expect(await PostDAO.findByArtist(db, "marco")).toEqual([]);
            expect(await PostDAO.findSingle(db)).toEqual([]);
            expect(await PostDAO.findTours(db)).toEqual([]);
            expect(await ConcertDAO.findAll(db)).toEqual([]);
            expect(await LikeDAO.findByLiker(db, "oscar")).toEqual([]);
            expect(await LikeDAO.countByPost(db, live.id)).toBe(0);
            expect(await CommentDAO.findByPost(db, live.id)).toEqual([]);
            expect(await PostMentionDAO.findByMentioned(db, "marco")).toEqual([]);
            expect(await BeenDAO.findByUser(db, "oscar")).toEqual([]);
            expect(await WannaGoDAO.findByUser(db, "oscar")).toEqual([]);

            // ...and shown with includeBanned
            expect(await UserDAO.findAll(db, true)).toHaveLength(3);
            expect(await UserDAO.findByUsername(db, "hugo", true)).not.toBeNull();
            expect(await ArtistDAO.findAll(db, true)).toHaveLength(2);
            expect(await FollowingDAO.findByFollowed(db, "hugo", true)).toHaveLength(2);
            expect(await FollowingDAO.exists(db, "oscar", "hugo", true)).toBe(true);
            expect(await PostDAO.findAll(db, true)).toHaveLength(2);
            expect(await PostDAO.findById(db, live.id, true)).not.toBeNull();
            expect(await ConcertDAO.findAll(db, true)).toHaveLength(3);
            expect(await LikeDAO.countByPost(db, live.id, true)).toBe(1);
            expect(await CommentDAO.findByPost(db, live.id, true)).toHaveLength(2);
            expect(await PostMentionDAO.findByMentioned(db, "marco", true)).toHaveLength(1);
            expect(await BeenDAO.findByUser(db, "oscar", true)).toHaveLength(1);
            expect(await WannaGoDAO.findByUser(db, "oscar", true)).toHaveLength(2);
        });
    });

    it("hides the follows, mentions, comments and reports of a banned user", async () => {
        await asUser(OSCAR, async db => {
            await ReportDAO.insert(db,
                { reporter: "oscar", account: "marco", post: null, comment: null, concert: null, reason: null });
            await ModerationDAO.setBanned(db, "marco", true);

            expect(sorted(await FollowingDAO.findByFollowed(db, "hugo"), "follower")).toEqual(["oscar"]);
            expect(await PostMentionDAO.findByPost(db, tour.id)).toEqual([]);
            expect(await PostMentionDAO.findByPost(db, tour.id, true)).toHaveLength(1);
            expect(await ReportDAO.findAll(db)).toEqual([]);
            expect(await ReportDAO.findAll(db, true)).toHaveLength(1);
            // Posts are not marco's, so they stay visible
            expect(await PostDAO.findAll(db)).toHaveLength(2);
        });
    });

    it("hides the comments of a banned author", async () => {
        await asUser(OSCAR, async db => {
            await ModerationDAO.setBanned(db, "oscar", true);
            const comments = await CommentDAO.findByPost(db, live.id);
            expect(comments.map(c => c.author)).toEqual(["hugo"]);
        });
    });
});
