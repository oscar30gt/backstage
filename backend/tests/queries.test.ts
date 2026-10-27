// Calls every DAO and service method as a user allowed to use it, and checks the result.
// Each test creates its starting rows with RLS off, then turns it on. Everything is rolled back.

import "./utils/preamble.ts";
import { describe, expect, it } from "vitest";
import { sequence, setRLS } from "./utils/db.ts";
import { HUGO, MARCO, NEWCOMER, OSCAR } from "./utils/constants.ts";
import { ArtistDAO, type ArtistVO } from "../src/tables/artists.ts";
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
import { UserDAO, type UserVO } from "../src/tables/users.ts";
import { VenueDAO, type VenueVO } from "../src/tables/venues.ts";
import { WannaGoDAO } from "../src/tables/wanna_go.ts";
import { PostService } from "../src/services/postService.ts";
import { DAOError } from "../src/lib/daoError.ts";
import { RegistrationService } from "../src/services/registrationService.ts";
import type { Database } from "../src/lib/database.ts";

// Rows the tests start from

const oscar: UserVO = { username: "oscar", name: "Óscar Grimal Torres", profilePic: null, authId: OSCAR };
const hugo: UserVO = { username: "hugo", name: "Hugo García Sánchez", profilePic: "https://pic", authId: HUGO };
const marco: UserVO = { username: "marco", name: "Marco Benavides Rubia", profilePic: null, authId: MARCO };

const hugoArtist: ArtistVO = { username: "hugo", biography: "Indie rock from Zaragoza.", genres: ["indie", "rock"], city: "Zaragoza" };
const marcoArtist: ArtistVO = { username: "marco", biography: null, genres: [], city: "Huesca" };

/** A single by hugo */
const live: Omit<PostVO, "id"> = {
    title: "Hugo en directo", description: "Presenting the new album live.", bannerPic: "https://banner",
    themeColor: "#ff0000", genre: "rock", ageRating: 18, commentsEnabled: true, owner: "hugo",
};

/** A tour by hugo */
const tour: Omit<PostVO, "id"> = {
    title: "Gira de otoño", description: null, bannerPic: null,
    themeColor: "#000000", genre: "indie", ageRating: null, commentsEnabled: true, owner: "hugo",
};

const sala: Omit<VenueVO, "id"> = { name: "Sala del Ebro", coordinates: { latitude: 41.6488, longitude: -0.8891 } };

/** A concert, without its post */
const concert: Omit<ConcertVO, "id" | "post"> = {
    venue: null, startTime: new Date(2027, 0, 15, 21), endTime: null, minPrice: null, maxPrice: null, ticketsUrl: null,
};

/** Sorted values of a field, to compare lists whose order is not fixed */
const sorted = <T, K extends keyof T>(rows: T[], key: K): T[K][] => rows.map(r => r[key]).sort();

/** Every user, in a single page */
const allUsers = async (db: Database, includeBanned = false): Promise<UserVO[]> =>
    UserDAO.search(db, { query: null, limit: 100, after: null }, includeBanned);

describe("UserDAO", () => {

    it("finds a user, with every column mapped", async () => {
        await sequence(async db => {
            await UserDAO.insert(db, hugo);
            expect(await UserDAO.findByUsername(db, "hugo")).toEqual(hugo);
        }, HUGO);
    });

    it("returns null for a missing user", async () => {
        expect(await sequence(db => UserDAO.findByUsername(db, "nobody"))).toBeNull();
    });

    it("finds a user by its authentication account", async () => {
        await sequence(async db => {
            await UserDAO.insert(db, hugo);
            expect(await UserDAO.findByAuthId(db, HUGO)).toEqual(hugo);
            expect(await UserDAO.findByAuthId(db, MARCO)).toBeNull();
        }, HUGO);
    });

    it("lists all users sorted by username when there is no query", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, marco);
            await UserDAO.insert(db, hugo);
            await setRLS(db, true);

            expect((await allUsers(db)).map(u => u.username)).toEqual(["hugo", "marco", "oscar"]);
        });
    });

    it("searches users by name or username, ignoring case and taking wildcards literally", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, marco);
            await UserDAO.insert(db, hugo);
            await setRLS(db, true);

            const usernames = async (query: string) =>
                (await UserDAO.search(db, { query, limit: 10, after: null })).map(u => u.username);
            expect(await usernames("NCHEZ")).toEqual(["hugo"]);
            expect(await usernames("ma")).toEqual(["marco", "oscar"]);
            expect(await usernames("OSC")).toEqual(["oscar"]);
            expect(await usernames("nobody")).toEqual([]);
            expect(await usernames("%")).toEqual([]);
            expect(await usernames("_")).toEqual([]);
        });
    });

    it("limits the search and starts it after a username", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, marco);
            await UserDAO.insert(db, hugo);
            await setRLS(db, true);

            const first = await UserDAO.search(db, { query: null, limit: 2, after: null });
            expect(first.map(u => u.username)).toEqual(["hugo", "marco"]);
            expect(await UserDAO.search(db, { query: null, limit: 2, after: "marco" })).toEqual([oscar]);
        });
    });

    it("updates only the given fields of a user", async () => {
        await sequence(async db => {
            await UserDAO.insert(db, hugo);
            expect(await UserDAO.updateByAuthId(db, HUGO, { name: "Hugo G." })).toEqual({ ...hugo, name: "Hugo G." });
            expect(await UserDAO.updateByAuthId(db, HUGO, { profilePic: "https://new" }))
                .toEqual({ ...hugo, name: "Hugo G.", profilePic: "https://new" });
            expect(await UserDAO.updateByAuthId(db, HUGO, { profilePic: null }))
                .toEqual({ ...hugo, name: "Hugo G.", profilePic: null });
            expect(await UserDAO.updateByAuthId(db, MARCO, { name: "Nobody" })).toBeNull();
        }, HUGO);
    });

    it("deletes a user by its authentication account", async () => {
        await sequence(async db => {
            await RegistrationService.register(db, { username: "newbie", name: "New User", profilePic: null, authId: NEWCOMER });
            expect(await UserDAO.deleteByAuthId(db, NEWCOMER)).toBe(true);
            expect(await UserDAO.findByUsername(db, "newbie")).toBeNull();
            expect(await SettingsDAO.findByOwner(db, "newbie")).toBeNull();
            expect(await UserDAO.deleteByAuthId(db, NEWCOMER)).toBe(false);
        }, NEWCOMER);
    });
});

describe("SettingsDAO and RegistrationService", () => {

    it("registers a user together with its settings", async () => {
        await sequence(async db => {
            await RegistrationService.register(db,
                { username: "newbie", name: "New User", profilePic: null, authId: NEWCOMER });
            expect(await UserDAO.findByUsername(db, "newbie")).not.toBeNull();
            expect(await SettingsDAO.findByOwner(db, "newbie")).toEqual({ owner: "newbie" });
        }, NEWCOMER);
    });

    it("inserts in settings", async () => {
        await sequence(async db => {
            await UserDAO.insert(db, { username: "newbie", name: "New User", profilePic: null, authId: NEWCOMER });
            await SettingsDAO.insert(db, { owner: "newbie" });
            expect(await SettingsDAO.findByOwner(db, "newbie")).toEqual({ owner: "newbie" });
        }, NEWCOMER);
    });
});

describe("ModerationDAO", () => {

    it("finds the moderation flags of a user", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await ModerationDAO.insert(db, { username: "oscar", isAdmin: true, banned: false });
            await setRLS(db, true);

            expect(await ModerationDAO.findByUsername(db, "oscar")).toEqual({ username: "oscar", isAdmin: true, banned: false });
            expect(await ModerationDAO.findByUsername(db, "hugo")).toBeNull();
        });
    });

    it("lists all rows, admins and banned users", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ModerationDAO.insert(db, { username: "oscar", isAdmin: true, banned: false });
            await ModerationDAO.insert(db, { username: "marco", isAdmin: false, banned: true });
            await setRLS(db, true);

            expect(sorted(await ModerationDAO.findAll(db), "username")).toEqual(["marco", "oscar"]);
            expect(sorted(await ModerationDAO.findAdmins(db), "username")).toEqual(["oscar"]);
            expect(sorted(await ModerationDAO.findBanned(db), "username")).toEqual(["marco"]);
        });
    });

    it("checks whether a user is admin or banned", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await ModerationDAO.insert(db, { username: "oscar", isAdmin: true, banned: false });
            await setRLS(db, true);

            expect(await ModerationDAO.isAdmin(db, "oscar")).toBe(true);
            expect(await ModerationDAO.isAdmin(db, "hugo")).toBe(false);
            expect(await ModerationDAO.isBanned(db, "oscar")).toBe(false);
            expect(await ModerationDAO.isBanned(db, "nobody")).toBe(false);
        });
    });

    it("bans and makes admin with setBanned and setAdmin, with or without a row", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await ModerationDAO.insert(db, { username: "oscar", isAdmin: true, banned: false });
            await setRLS(db, true);

            await ModerationDAO.setBanned(db, "hugo", true);
            expect(await ModerationDAO.findByUsername(db, "hugo")).toEqual({ username: "hugo", isAdmin: false, banned: true });

            // Updates the existing row, keeping banned
            await ModerationDAO.setAdmin(db, "hugo", true);
            expect(await ModerationDAO.findByUsername(db, "hugo")).toEqual({ username: "hugo", isAdmin: true, banned: true });
            expect(sorted(await ModerationDAO.findBanned(db), "username")).toEqual(["hugo"]);
        }, OSCAR);
    });

    it("inserts, updates and deletes a row", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ModerationDAO.insert(db, { username: "oscar", isAdmin: true, banned: false });
            await setRLS(db, true);

            await ModerationDAO.insert(db, { username: "marco", isAdmin: false, banned: true });
            expect(await ModerationDAO.isBanned(db, "marco")).toBe(true);

            expect(await ModerationDAO.update(db, { username: "marco", isAdmin: true, banned: false })).toBe(true);
            expect(await ModerationDAO.isAdmin(db, "marco")).toBe(true);
            expect(await ModerationDAO.update(db, { username: "hugo", isAdmin: true, banned: false })).toBe(false);

            expect(await ModerationDAO.delete(db, "marco")).toBe(true);
            expect(await ModerationDAO.findByUsername(db, "marco")).toBeNull();
        }, OSCAR);
    });
});

describe("ArtistDAO", () => {

    it("finds an artist, with every column mapped", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            await ArtistDAO.insert(db, marcoArtist);
            await setRLS(db, true);

            expect(await ArtistDAO.findByUsername(db, "hugo")).toEqual(hugoArtist);
            expect(await ArtistDAO.findByUsername(db, "marco")).toEqual(marcoArtist);
            expect(await ArtistDAO.findByUsername(db, "oscar")).toBeNull();
        });
    });

    it("lists all artists sorted by username", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, marcoArtist);
            await ArtistDAO.insert(db, hugoArtist);
            await setRLS(db, true);

            expect((await ArtistDAO.findAll(db)).map(a => a.username)).toEqual(["hugo", "marco"]);
        });
    });

    it("inserts, updates and deletes an artist", async () => {
        await sequence(async db => {
            await UserDAO.insert(db, oscar);

            const vo = { username: "oscar", biography: null, genres: ["jazz"], city: null };
            await ArtistDAO.insert(db, vo);
            expect(await ArtistDAO.findByUsername(db, "oscar")).toEqual(vo);

            expect(await ArtistDAO.update(db, { ...vo, city: "Teruel" })).toBe(true);
            expect((await ArtistDAO.findByUsername(db, "oscar"))!.city).toBe("Teruel");

            expect(await ArtistDAO.delete(db, "oscar")).toBe(true);
            // The user is kept
            expect(await UserDAO.findByUsername(db, "oscar")).not.toBeNull();
        }, OSCAR);
    });
});

describe("FollowingDAO", () => {

    it("lists the artists a user follows and the followers of an artist", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            await FollowingDAO.insert(db, { follower: "oscar", followed: "hugo" });
            await FollowingDAO.insert(db, { follower: "marco", followed: "hugo" });
            await setRLS(db, true);

            expect(await FollowingDAO.findByFollower(db, "oscar"))
                .toEqual([{ follower: "oscar", followed: "hugo", date: expect.any(Date) }]);
            expect(sorted(await FollowingDAO.findByFollowed(db, "hugo"), "follower")).toEqual(["marco", "oscar"]);
        });
    });

    it("checks whether a user follows an artist", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            await ArtistDAO.insert(db, marcoArtist);
            await FollowingDAO.insert(db, { follower: "oscar", followed: "hugo" });
            await setRLS(db, true);

            expect(await FollowingDAO.exists(db, "oscar", "hugo")).toBe(true);
            expect(await FollowingDAO.exists(db, "oscar", "marco")).toBe(false);
        });
    });

    it("follows and unfollows an artist", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, marcoArtist);
            await setRLS(db, true);

            const date = new Date("2026-01-01T10:00:00Z");
            await FollowingDAO.insert(db, { follower: "oscar", followed: "marco", date });
            expect(await FollowingDAO.findByFollowed(db, "marco")).toEqual([{ follower: "oscar", followed: "marco", date }]);

            expect(await FollowingDAO.delete(db, "oscar", "marco")).toBe(true);
            expect(await FollowingDAO.exists(db, "oscar", "marco")).toBe(false);
        }, OSCAR);
    });
});

describe("PostDAO and PostService", () => {

    it("finds a post, with every column mapped", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await ArtistDAO.insert(db, hugoArtist);
            const id = await PostDAO.insert(db, live);
            await setRLS(db, true);

            expect(typeof id).toBe("number");
            expect(await PostDAO.findById(db, id)).toEqual({ id, ...live });
        });
    });

    it("lists posts newest first", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            await ArtistDAO.insert(db, marcoArtist);
            const liveId = await PostDAO.insert(db, live);
            const tourId = await PostDAO.insert(db, tour);
            await setRLS(db, true);

            expect((await PostDAO.findAll(db)).map(p => p.id)).toEqual([tourId, liveId]);
            expect((await PostDAO.findByOwner(db, "hugo")).map(p => p.id)).toEqual([tourId, liveId]);
            expect(await PostDAO.findByOwner(db, "marco")).toEqual([]);
        });
    });

    it("finds posts by artist (owner or mentioned) and by genre", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            await ArtistDAO.insert(db, marcoArtist);
            const liveId = await PostDAO.insert(db, live);
            const tourId = await PostDAO.insert(db, tour);
            await PostMentionDAO.insert(db, { post: tourId, mentioned: "marco" });
            await setRLS(db, true);

            expect((await PostDAO.findByArtist(db, "hugo")).map(p => p.id)).toEqual([tourId, liveId]);
            expect((await PostDAO.findByArtist(db, "marco")).map(p => p.id)).toEqual([tourId]);
            expect((await PostDAO.findByGenre(db, "rock")).map(p => p.id)).toEqual([liveId]);
        });
    });

    it("tells singles from tours", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await ArtistDAO.insert(db, hugoArtist);
            const liveId = await PostDAO.insert(db, live);
            const tourId = await PostDAO.insert(db, tour);
            await ConcertDAO.insert(db, { ...concert, post: liveId });
            await ConcertDAO.insert(db, { ...concert, post: tourId });
            await ConcertDAO.insert(db, { ...concert, post: tourId });
            await setRLS(db, true);

            expect((await PostDAO.findSingle(db)).map(p => p.id)).toEqual([liveId]);
            expect((await PostDAO.findTours(db)).map(p => p.id)).toEqual([tourId]);
        });
    });

    it("inserts, updates and deletes a post", async () => {
        await sequence(async db => {
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, marcoArtist);

            const vo = { ...tour, title: "Marco solo", owner: "marco" };
            const id = await PostDAO.insert(db, vo);
            expect(await PostDAO.findById(db, id)).toEqual({ id, ...vo });

            expect(await PostDAO.update(db, { id, ...vo, title: "Marco live" })).toBe(true);
            expect((await PostDAO.findById(db, id))!.title).toBe("Marco live");

            expect(await PostDAO.delete(db, id)).toBe(true);
            expect(await PostDAO.findById(db, id)).toBeNull();
        }, MARCO);
    });

    it("creates a post with its concerts and mentions", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            await ArtistDAO.insert(db, marcoArtist);
            await setRLS(db, true);

            const id = await PostService.post(db, tour, [concert, concert], ["marco"]);
            expect(await PostMentionDAO.findByPost(db, id)).toEqual([{ post: id, mentioned: "marco" }]);
            expect(await ConcertDAO.findByPost(db, id)).toHaveLength(2);
        }, HUGO);
    });

    it("creates a post without mentions by default", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await ArtistDAO.insert(db, hugoArtist);
            await setRLS(db, true);

            const id = await PostService.post(db, live, [concert]);
            expect(await PostMentionDAO.findByPost(db, id)).toEqual([]);
            expect(await ConcertDAO.findByPost(db, id)).toHaveLength(1);
        }, HUGO);
    });

    it("refuses to create a post without concerts", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await ArtistDAO.insert(db, hugoArtist);
            await setRLS(db, true);

            await expect(PostService.post(db, live, [])).rejects.toThrow(DAOError);
            expect(await PostDAO.findByOwner(db, "hugo")).toEqual([]);
        }, HUGO);
    });
});

describe("VenueDAO", () => {

    it("finds a venue, with its coordinates", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            const id = await VenueDAO.insert(db, sala);
            await setRLS(db, true);

            const venue = await VenueDAO.findById(db, id);
            expect(venue).toEqual({ id, name: "Sala del Ebro", coordinates: expect.any(Object) });
            expect(venue!.coordinates.latitude).toBeCloseTo(41.6488, 4);
            expect(venue!.coordinates.longitude).toBeCloseTo(-0.8891, 4);
        });
    });

    it("lists all venues sorted by name", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await VenueDAO.insert(db, sala);
            await VenueDAO.insert(db, { name: "Auditorio Alto", coordinates: { latitude: 42.1401, longitude: -0.4089 } });
            await setRLS(db, true);

            expect((await VenueDAO.findAll(db)).map(v => v.name)).toEqual(["Auditorio Alto", "Sala del Ebro"]);
        });
    });

    it("inserts a venue", async () => {
        await sequence(async db => {
            await UserDAO.insert(db, marco);

            const id = await VenueDAO.insert(db, { name: "Plaza", coordinates: { latitude: 40.5, longitude: -3.7 } });
            const venue = await VenueDAO.findById(db, id);
            expect(venue!.coordinates.latitude).toBeCloseTo(40.5);
            expect(venue!.coordinates.longitude).toBeCloseTo(-3.7);
        }, MARCO);
    });
});

describe("ConcertDAO", () => {

    it("finds a concert, with every column mapped", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, live);
            const venueId = await VenueDAO.insert(db, sala);
            const vo = {
                post: postId, venue: venueId, startTime: new Date(2027, 0, 15, 21), endTime: new Date(2027, 0, 15, 23, 30),
                minPrice: 10, maxPrice: 25, ticketsUrl: "https://tickets",
            };
            const id = await ConcertDAO.insert(db, vo);
            await setRLS(db, true);

            expect(await ConcertDAO.findById(db, id)).toEqual({ id, ...vo });
        });
    });

    it("lists concerts sorted by start time", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await ArtistDAO.insert(db, hugoArtist);
            const liveId = await PostDAO.insert(db, live);
            const tourId = await PostDAO.insert(db, tour);
            const second = await ConcertDAO.insert(db, { ...concert, post: tourId, startTime: new Date(2027, 2, 8, 20) });
            const first = await ConcertDAO.insert(db, { ...concert, post: tourId, startTime: new Date(2027, 2, 1, 20) });
            const single = await ConcertDAO.insert(db, { ...concert, post: liveId, startTime: new Date(2027, 0, 15, 21) });
            await setRLS(db, true);

            expect((await ConcertDAO.findAll(db)).map(c => c.id)).toEqual([single, first, second]);
            expect((await ConcertDAO.findByPost(db, tourId)).map(c => c.id)).toEqual([first, second]);
        });
    });

    it("inserts, updates and deletes a concert", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, tour);
            await setRLS(db, true);

            const vo = { ...concert, post: postId, ticketsUrl: "https://tickets" };
            const id = await ConcertDAO.insert(db, vo);
            expect(await ConcertDAO.findById(db, id)).toEqual({ id, ...vo });

            expect(await ConcertDAO.update(db, { id, ...vo, minPrice: 5, maxPrice: 9 })).toBe(true);
            expect((await ConcertDAO.findById(db, id))!.maxPrice).toBe(9);

            expect(await ConcertDAO.delete(db, id)).toBe(true);
            expect(await ConcertDAO.findById(db, id)).toBeNull();
        }, HUGO);
    });
});

describe("LikeDAO", () => {

    it("lists the likes of a post and of a user", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await ArtistDAO.insert(db, hugoArtist);
            const liveId = await PostDAO.insert(db, live);
            const tourId = await PostDAO.insert(db, tour);
            await LikeDAO.insert(db, { liker: "oscar", liked: liveId });
            await LikeDAO.insert(db, { liker: "oscar", liked: tourId });
            await setRLS(db, true);

            expect(await LikeDAO.findByPost(db, liveId)).toEqual([{ liker: "oscar", liked: liveId, date: expect.any(Date) }]);
            expect(sorted(await LikeDAO.findByLiker(db, "oscar"), "liked")).toEqual([liveId, tourId].sort());
        });
    });

    it("counts likes and checks whether a user likes a post", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, live);
            await LikeDAO.insert(db, { liker: "oscar", liked: postId });
            await LikeDAO.insert(db, { liker: "hugo", liked: postId });
            await setRLS(db, true);

            expect(await LikeDAO.countByPost(db, postId)).toBe(2);
            expect(await LikeDAO.exists(db, "oscar", postId)).toBe(true);
            expect(await LikeDAO.exists(db, "marco", postId)).toBe(false);
        });
    });

    it("likes and unlikes a post", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, live);
            await setRLS(db, true);

            await LikeDAO.insert(db, { liker: "marco", liked: postId });
            expect(await LikeDAO.exists(db, "marco", postId)).toBe(true);
            expect(await LikeDAO.delete(db, "marco", postId)).toBe(true);
            expect(await LikeDAO.exists(db, "marco", postId)).toBe(false);
        }, MARCO);
    });
});

describe("CommentDAO", () => {

    it("lists the comments of a post and the replies to a comment", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, live);
            const rootId = await CommentDAO.insert(db, { author: "oscar", post: postId, content: "See you there!", parent: null });
            await CommentDAO.insert(db, { author: "hugo", post: postId, content: "Thanks!", parent: rootId });
            await setRLS(db, true);

            const comments = await CommentDAO.findByPost(db, postId);
            expect(sorted(comments, "content")).toEqual(["See you there!", "Thanks!"]);

            const root = await CommentDAO.findById(db, rootId);
            expect(root).toEqual({
                id: rootId, author: "oscar", post: postId, date: expect.any(Date), content: "See you there!", parent: null,
            });
            expect(comments).toContainEqual(root);

            const replies = await CommentDAO.findReplies(db, rootId);
            expect(replies.map(c => [c.author, c.content])).toEqual([["hugo", "Thanks!"]]);
        });
    });

    it("inserts, updates and deletes a comment", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, live);
            await setRLS(db, true);

            const id = await CommentDAO.insert(db, { author: "marco", post: postId, content: "Hi", parent: null });
            expect((await CommentDAO.findById(db, id))!.content).toBe("Hi");

            expect(await CommentDAO.updateContent(db, id, "Hello")).toBe(true);
            expect((await CommentDAO.findById(db, id))!.content).toBe("Hello");

            expect(await CommentDAO.delete(db, id)).toBe(true);
            expect(await CommentDAO.findById(db, id)).toBeNull();
        }, MARCO);
    });
});

describe("PostMentionDAO", () => {

    it("lists the mentions of a post and of an artist", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            await ArtistDAO.insert(db, marcoArtist);
            const postId = await PostDAO.insert(db, tour);
            await PostMentionDAO.insert(db, { post: postId, mentioned: "marco" });
            await setRLS(db, true);

            expect(await PostMentionDAO.findByPost(db, postId)).toEqual([{ post: postId, mentioned: "marco" }]);
            expect(await PostMentionDAO.findByMentioned(db, "marco")).toEqual([{ post: postId, mentioned: "marco" }]);
        });
    });

    it("mentions and unmentions an artist", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            await ArtistDAO.insert(db, marcoArtist);
            const postId = await PostDAO.insert(db, live);
            await setRLS(db, true);

            await PostMentionDAO.insert(db, { post: postId, mentioned: "marco" });
            expect(await PostMentionDAO.findByPost(db, postId)).toEqual([{ post: postId, mentioned: "marco" }]);
            expect(await PostMentionDAO.delete(db, postId, "marco")).toBe(true);
            expect(await PostMentionDAO.findByPost(db, postId)).toEqual([]);
        }, HUGO);
    });
});

describe("BeenDAO", () => {

    it("lists the concerts of a user and the attendees of a concert", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, live);
            const concertId = await ConcertDAO.insert(db, { ...concert, post: postId });
            await BeenDAO.insert(db, { who: "oscar", concert: concertId, rating: 5 });
            await setRLS(db, true);

            const expected = [{ who: "oscar", concert: concertId, rating: 5 }];
            expect(await BeenDAO.findByUser(db, "oscar")).toEqual(expected);
            expect(await BeenDAO.findByConcert(db, concertId)).toEqual(expected);
        });
    });

    it("marks, rates and unmarks a concert", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, live);
            const concertId = await ConcertDAO.insert(db, { ...concert, post: postId });
            await setRLS(db, true);

            await BeenDAO.insert(db, { who: "marco", concert: concertId, rating: null });
            expect(await BeenDAO.updateRating(db, "marco", concertId, 3)).toBe(true);
            expect(await BeenDAO.findByUser(db, "marco")).toEqual([{ who: "marco", concert: concertId, rating: 3 }]);
            expect(await BeenDAO.delete(db, "marco", concertId)).toBe(true);
        }, MARCO);
    });
});

describe("WannaGoDAO", () => {

    it("lists the concerts of a user and the users of a concert", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, tour);
            const first = await ConcertDAO.insert(db, { ...concert, post: postId });
            const second = await ConcertDAO.insert(db, { ...concert, post: postId });
            const other = await ConcertDAO.insert(db, { ...concert, post: postId });
            await WannaGoDAO.insert(db, { who: "oscar", concert: first });
            await WannaGoDAO.insert(db, { who: "oscar", concert: second });
            await setRLS(db, true);

            expect(sorted(await WannaGoDAO.findByUser(db, "oscar"), "concert")).toEqual([first, second].sort());
            expect(await WannaGoDAO.findByConcert(db, first)).toEqual([{ who: "oscar", concert: first, date: expect.any(Date) }]);
            expect(await WannaGoDAO.exists(db, "oscar", first)).toBe(true);
            expect(await WannaGoDAO.exists(db, "oscar", other)).toBe(false);
        });
    });

    it("marks and unmarks a concert", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, live);
            const concertId = await ConcertDAO.insert(db, { ...concert, post: postId });
            await setRLS(db, true);

            await WannaGoDAO.insert(db, { who: "marco", concert: concertId });
            expect(await WannaGoDAO.exists(db, "marco", concertId)).toBe(true);
            expect(await WannaGoDAO.delete(db, "marco", concertId)).toBe(true);
            expect(await WannaGoDAO.exists(db, "marco", concertId)).toBe(false);
        }, MARCO);
    });
});

describe("ReportDAO", () => {

    it("inserts, finds and deletes reports of every kind", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, live);
            const concertId = await ConcertDAO.insert(db, { ...concert, post: postId });
            const commentId = await CommentDAO.insert(db, { author: "hugo", post: postId, content: "Hi", parent: null });
            await setRLS(db, true);

            const none = { reporter: "marco", account: null, post: null, comment: null, concert: null, reason: null };
            const onAccount = await ReportDAO.insert(db, { ...none, account: "hugo", reason: "spam" });
            const onPost = await ReportDAO.insert(db, { ...none, post: postId });
            const onComment = await ReportDAO.insert(db, { ...none, comment: commentId });
            const onConcert = await ReportDAO.insert(db, { ...none, concert: concertId });

            expect(await ReportDAO.findById(db, onAccount)).toEqual({
                id: onAccount, reporter: "marco", account: "hugo", post: null, comment: null, concert: null,
                reason: "spam", date: expect.any(Date),
            });
            expect((await ReportDAO.findByAccount(db, "hugo")).map(r => r.id)).toEqual([onAccount]);
            expect((await ReportDAO.findByPost(db, postId)).map(r => r.id)).toEqual([onPost]);
            expect((await ReportDAO.findByComment(db, commentId)).map(r => r.id)).toEqual([onComment]);
            expect((await ReportDAO.findByConcert(db, concertId)).map(r => r.id)).toEqual([onConcert]);
            expect(await ReportDAO.findByReporter(db, "marco")).toHaveLength(4);
            expect(await ReportDAO.findAll(db)).toHaveLength(4);

            expect(await ReportDAO.delete(db, onPost)).toBe(true);
            expect(await ReportDAO.findById(db, onPost)).toBeNull();
        }, MARCO);
    });
});

describe("includeBanned", () => {

    it("hides a banned artist and everything about their posts", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ModerationDAO.insert(db, { username: "oscar", isAdmin: true, banned: false });
            await ArtistDAO.insert(db, hugoArtist);
            await ArtistDAO.insert(db, marcoArtist);
            await FollowingDAO.insert(db, { follower: "oscar", followed: "hugo" });
            await FollowingDAO.insert(db, { follower: "marco", followed: "hugo" });
            const liveId = await PostDAO.insert(db, live);
            const tourId = await PostDAO.insert(db, tour);
            await PostMentionDAO.insert(db, { post: tourId, mentioned: "marco" });
            const liveConcert = await ConcertDAO.insert(db, { ...concert, post: liveId });
            const tourConcert = await ConcertDAO.insert(db, { ...concert, post: tourId });
            await ConcertDAO.insert(db, { ...concert, post: tourId });
            await LikeDAO.insert(db, { liker: "oscar", liked: liveId });
            await LikeDAO.insert(db, { liker: "oscar", liked: tourId });
            const rootId = await CommentDAO.insert(db, { author: "oscar", post: liveId, content: "See you there!", parent: null });
            await CommentDAO.insert(db, { author: "hugo", post: liveId, content: "Thanks!", parent: rootId });
            await BeenDAO.insert(db, { who: "oscar", concert: liveConcert, rating: 5 });
            await WannaGoDAO.insert(db, { who: "oscar", concert: tourConcert });
            await setRLS(db, true);

            await ModerationDAO.setBanned(db, "hugo", true);

            // Hidden by default...
            expect(sorted(await allUsers(db), "username")).toEqual(["marco", "oscar"]);
            expect(await UserDAO.findByUsername(db, "hugo")).toBeNull();
            expect(sorted(await ArtistDAO.findAll(db), "username")).toEqual(["marco"]);
            expect(await ArtistDAO.findByUsername(db, "hugo")).toBeNull();
            expect(await FollowingDAO.findByFollowed(db, "hugo")).toEqual([]);
            expect(await FollowingDAO.exists(db, "oscar", "hugo")).toBe(false);
            expect(await PostDAO.findAll(db)).toEqual([]);
            expect(await PostDAO.findById(db, liveId)).toBeNull();
            expect(await PostDAO.findByArtist(db, "marco")).toEqual([]);
            expect(await PostDAO.findSingle(db)).toEqual([]);
            expect(await PostDAO.findTours(db)).toEqual([]);
            expect(await ConcertDAO.findAll(db)).toEqual([]);
            expect(await LikeDAO.findByLiker(db, "oscar")).toEqual([]);
            expect(await LikeDAO.countByPost(db, liveId)).toBe(0);
            expect(await CommentDAO.findByPost(db, liveId)).toEqual([]);
            expect(await PostMentionDAO.findByMentioned(db, "marco")).toEqual([]);
            expect(await BeenDAO.findByUser(db, "oscar")).toEqual([]);
            expect(await WannaGoDAO.findByUser(db, "oscar")).toEqual([]);

            // ...and shown with includeBanned
            expect(await allUsers(db, true)).toHaveLength(3);
            expect(await UserDAO.findByUsername(db, "hugo", true)).not.toBeNull();
            expect(await ArtistDAO.findAll(db, true)).toHaveLength(2);
            expect(await FollowingDAO.findByFollowed(db, "hugo", true)).toHaveLength(2);
            expect(await FollowingDAO.exists(db, "oscar", "hugo", true)).toBe(true);
            expect(await PostDAO.findAll(db, true)).toHaveLength(2);
            expect(await PostDAO.findById(db, liveId, true)).not.toBeNull();
            expect(await ConcertDAO.findAll(db, true)).toHaveLength(3);
            expect(await LikeDAO.countByPost(db, liveId, true)).toBe(1);
            expect(await CommentDAO.findByPost(db, liveId, true)).toHaveLength(2);
            expect(await PostMentionDAO.findByMentioned(db, "marco", true)).toHaveLength(1);
            expect(await BeenDAO.findByUser(db, "oscar", true)).toHaveLength(1);
            expect(await WannaGoDAO.findByUser(db, "oscar", true)).toHaveLength(1);
        }, OSCAR);
    });

    it("hides the follows, mentions and reports of a banned user", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ModerationDAO.insert(db, { username: "oscar", isAdmin: true, banned: false });
            await ArtistDAO.insert(db, hugoArtist);
            await ArtistDAO.insert(db, marcoArtist);
            await FollowingDAO.insert(db, { follower: "oscar", followed: "hugo" });
            await FollowingDAO.insert(db, { follower: "marco", followed: "hugo" });
            await PostDAO.insert(db, live);
            const tourId = await PostDAO.insert(db, tour);
            await PostMentionDAO.insert(db, { post: tourId, mentioned: "marco" });
            await setRLS(db, true);

            await ReportDAO.insert(db, { reporter: "oscar", account: "marco", post: null, comment: null, concert: null, reason: null });
            await ModerationDAO.setBanned(db, "marco", true);

            expect(sorted(await FollowingDAO.findByFollowed(db, "hugo"), "follower")).toEqual(["oscar"]);
            expect(await PostMentionDAO.findByPost(db, tourId)).toEqual([]);
            expect(await PostMentionDAO.findByPost(db, tourId, true)).toHaveLength(1);
            expect(await ReportDAO.findAll(db)).toEqual([]);
            expect(await ReportDAO.findAll(db, true)).toHaveLength(1);
            // The posts are not marco's, so they stay visible
            expect(await PostDAO.findAll(db)).toHaveLength(2);
        }, OSCAR);
    });

    it("hides the comments of a banned author", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await ModerationDAO.insert(db, { username: "oscar", isAdmin: true, banned: false });
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, live);
            const rootId = await CommentDAO.insert(db, { author: "oscar", post: postId, content: "See you there!", parent: null });
            await CommentDAO.insert(db, { author: "hugo", post: postId, content: "Thanks!", parent: rootId });
            await setRLS(db, true);

            await ModerationDAO.setBanned(db, "oscar", true);
            expect((await CommentDAO.findByPost(db, postId)).map(c => c.author)).toEqual(["hugo"]);
        }, OSCAR);
    });
});
