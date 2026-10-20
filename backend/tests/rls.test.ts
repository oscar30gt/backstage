// Area 3: row level security works.
// Each test tries something through the DAOs as a given user, and checks that the
// policies allow it, or block it and make it fail.
//
// How RLS blocks things:
//   - SELECT, UPDATE and DELETE silently skip the rows the user cannot see or change:
//     the DAOs return null / [] / false.
//   - INSERT, and UPDATEs that would leave a row the user cannot own, throw RLS_ERROR.
//
// Tables start empty. Each test creates the rows it starts from with RLS off,
// turns it back on and then acts as a user. Every sequence is rolled back.

import "./utils/preamble.ts";
import { describe, expect, it } from "vitest";
import { RLS_ERROR, sequence, setRLS, switchUser } from "./utils/db.ts";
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
import { ReportDAO, type ReportVO } from "../src/tables/reports.ts";
import { SettingsDAO } from "../src/tables/settings.ts";
import { UserDAO, type UserVO } from "../src/tables/users.ts";
import { VenueDAO } from "../src/tables/venues.ts";
import { WannaGoDAO } from "../src/tables/wanna_go.ts";

// Rows the tests start from

const oscar: UserVO = { username: "oscar", name: "Óscar", profilePic: null, authId: OSCAR };
const hugo: UserVO = { username: "hugo", name: "Hugo", profilePic: null, authId: HUGO };
const marco: UserVO = { username: "marco", name: "Marco", profilePic: null, authId: MARCO };

const hugoArtist: ArtistVO = { username: "hugo", biography: null, genres: [], city: null };
const marcoArtist: ArtistVO = { username: "marco", biography: null, genres: [], city: null };

/** A post by hugo */
const post: Omit<PostVO, "id"> = {
    title: "Hugo en directo", description: null, bannerPic: null, themeColor: "#000000",
    genre: null, ageRating: null, commentsEnabled: true, owner: "hugo",
};

/** A concert, without its post */
const concert: Omit<ConcertVO, "id" | "post"> = {
    venue: null, startTime: new Date(2027, 0, 15, 21), endTime: null, minPrice: null, maxPrice: null, ticketsUrl: null,
};

/** A report about nothing yet: set exactly one target */
const report: Omit<ReportVO, "id" | "date"> = {
    reporter: "marco", account: null, post: null, comment: null, concert: null, reason: "spam",
};

describe("anonymous", () => {

    it("reads public data", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await ModerationDAO.insert(db, { username: "oscar", isAdmin: true, banned: false });
            await ArtistDAO.insert(db, hugoArtist);
            await PostDAO.insert(db, post);
            await VenueDAO.insert(db, { name: "Sala", coordinates: { latitude: 41.6, longitude: -0.9 } });
            await setRLS(db, true);

            expect(await UserDAO.findAll(db)).toHaveLength(2);
            expect(await ArtistDAO.findAll(db)).toHaveLength(1);
            expect(await PostDAO.findAll(db)).toHaveLength(1);
            expect(await ModerationDAO.findAll(db)).toHaveLength(1);
            expect(await VenueDAO.findAll(db)).toHaveLength(1);
        });
    });

    it("does not see settings", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await SettingsDAO.insert(db, { owner: "hugo" });
            await setRLS(db, true);

            expect(await SettingsDAO.findByOwner(db, "hugo")).toBeNull();
        });
    });

    it("cannot sign up without a Supabase Auth user", async () => {
        await expect(sequence(db => UserDAO.insert(db,
            { username: "ghost", name: "Ghost", profilePic: null, authId: NEWCOMER }
        ))).rejects.toThrow(RLS_ERROR);
    });

    it("cannot add venues", async () => {
        await expect(sequence(db => VenueDAO.insert(db,
            { name: "Nowhere", coordinates: { latitude: 0, longitude: 0 } }
        ))).rejects.toThrow(RLS_ERROR);
    });

    it("cannot change or delete anything", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await ModerationDAO.insert(db, { username: "oscar", isAdmin: true, banned: false });
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, post);
            const commentId = await CommentDAO.insert(db, { author: "oscar", post: postId, content: "Hi", parent: null });
            await setRLS(db, true);

            expect(await UserDAO.update(db, { ...hugo, name: "Hacked" })).toBe(false);
            expect(await PostDAO.update(db, { id: postId, ...post, title: "Hacked" })).toBe(false);
            expect(await PostDAO.delete(db, postId)).toBe(false);
            expect(await CommentDAO.delete(db, commentId)).toBe(false);
            expect(await ModerationDAO.delete(db, "oscar")).toBe(false);
        });
    });
});

describe("users", () => {

    it("can only be created with your own Supabase Auth id", async () => {
        await expect(sequence(db => UserDAO.insert(db,
            { username: "impostor", name: "Impostor", profilePic: null, authId: "00000000-0000-0000-0000-000000000099" }
        ), NEWCOMER)).rejects.toThrow(RLS_ERROR);
    });

    it("can be edited and deleted by their owner", async () => {
        await sequence(async db => {
            await UserDAO.insert(db, hugo);
            expect(await UserDAO.update(db, { ...hugo, name: "Hugo G." })).toBe(true);
            expect(await UserDAO.delete(db, "hugo")).toBe(true);
        }, HUGO);
    });

    it("cannot be edited or deleted by other users", async () => {
        await sequence(async db => {
            await UserDAO.insert(db, hugo);

            await switchUser(db, MARCO);
            expect(await UserDAO.update(db, { ...hugo, name: "Hacked" })).toBe(false);
            expect(await UserDAO.delete(db, "hugo")).toBe(false);
        }, HUGO);
    });

    it("cannot be edited or deleted by admins", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await ModerationDAO.insert(db, { username: "oscar", isAdmin: true, banned: false });
            await setRLS(db, true);

            expect(await UserDAO.update(db, { ...hugo, name: "Moderated" })).toBe(false);
            expect(await UserDAO.delete(db, "hugo")).toBe(false);
        }, OSCAR);
    });

    it("cannot be moved to another Supabase Auth id", async () => {
        await expect(sequence(async db => {
            await UserDAO.insert(db, hugo);
            await UserDAO.update(db, { ...hugo, authId: "00000000-0000-0000-0000-000000000099" });
        }, HUGO)).rejects.toThrow(RLS_ERROR);
    });
});

describe("settings", () => {

    it("are only visible to their owner", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await SettingsDAO.insert(db, { owner: "hugo" });
            await SettingsDAO.insert(db, { owner: "marco" });
            await setRLS(db, true);

            expect(await SettingsDAO.findByOwner(db, "hugo")).toEqual({ owner: "hugo" });
            expect(await SettingsDAO.findByOwner(db, "marco")).toBeNull();
        }, HUGO);
    });

    it("cannot be created for another user", async () => {
        await expect(sequence(async db => {
            await UserDAO.insert(db, { username: "newbie", name: "New", profilePic: null, authId: NEWCOMER });

            await switchUser(db, HUGO);
            await SettingsDAO.insert(db, { owner: "newbie" });
        }, NEWCOMER)).rejects.toThrow(RLS_ERROR);
    });
});

describe("moderation", () => {

    it("is visible to everyone", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await ModerationDAO.insert(db, { username: "oscar", isAdmin: true, banned: false });
            await setRLS(db, true);

            expect(await ModerationDAO.isAdmin(db, "oscar")).toBe(true);
            await switchUser(db, HUGO);
            expect(await ModerationDAO.findAll(db)).toHaveLength(1);
        });
    });

    it("does not let users make themselves admin", async () => {
        await expect(sequence(async db => {
            await UserDAO.insert(db, hugo);
            await ModerationDAO.setAdmin(db, "hugo", true);
        }, HUGO)).rejects.toThrow(RLS_ERROR);

        await expect(sequence(async db => {
            await UserDAO.insert(db, hugo);
            await ModerationDAO.insert(db, { username: "hugo", isAdmin: true, banned: false });
        }, HUGO)).rejects.toThrow(RLS_ERROR);
    });

    it("does not let banned users unban themselves", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await ModerationDAO.insert(db, { username: "hugo", isAdmin: false, banned: true });
            await setRLS(db, true);

            expect(await ModerationDAO.update(db, { username: "hugo", isAdmin: false, banned: false })).toBe(false);
            expect(await ModerationDAO.delete(db, "hugo")).toBe(false);
            expect(await ModerationDAO.isBanned(db, "hugo")).toBe(true);
        }, HUGO);

        // setBanned updates through an upsert, whose INSERT check fails
        await expect(sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await ModerationDAO.insert(db, { username: "hugo", isAdmin: false, banned: true });
            await setRLS(db, true);

            await ModerationDAO.setBanned(db, "hugo", false);
        }, HUGO)).rejects.toThrow(RLS_ERROR);
    });

    it("does not let users change the admins", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, marco);
            await ModerationDAO.insert(db, { username: "oscar", isAdmin: true, banned: false });
            await setRLS(db, true);

            expect(await ModerationDAO.update(db, { username: "oscar", isAdmin: false, banned: true })).toBe(false);
            expect(await ModerationDAO.delete(db, "oscar")).toBe(false);
            expect(await ModerationDAO.isAdmin(db, "oscar")).toBe(true);
        }, MARCO);
    });

    it("lets admins ban, unban and name other admins", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ModerationDAO.insert(db, { username: "oscar", isAdmin: true, banned: false });
            await setRLS(db, true);

            await ModerationDAO.setBanned(db, "marco", true);
            expect(await ModerationDAO.isBanned(db, "marco")).toBe(true);
            await ModerationDAO.setBanned(db, "marco", false);
            expect(await ModerationDAO.isBanned(db, "marco")).toBe(false);

            // The new admin can moderate too
            await ModerationDAO.setAdmin(db, "hugo", true);
            await switchUser(db, HUGO);
            await ModerationDAO.setBanned(db, "marco", true);
            expect(await ModerationDAO.isBanned(db, "marco")).toBe(true);
            expect(await ModerationDAO.delete(db, "marco")).toBe(true);
        }, OSCAR);
    });
});

describe("artists", () => {

    it("cannot be created for another user", async () => {
        await expect(sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await setRLS(db, true);

            await ArtistDAO.insert(db, { username: "oscar", biography: null, genres: [], city: null });
        }, HUGO)).rejects.toThrow(RLS_ERROR);
    });

    it("can only be edited and deleted by their owner", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, marcoArtist);
            await setRLS(db, true);

            expect(await ArtistDAO.update(db, { ...marcoArtist, biography: "Hacked" })).toBe(false);
            expect(await ArtistDAO.delete(db, "marco")).toBe(false);

            await switchUser(db, MARCO);
            expect(await ArtistDAO.update(db, { ...marcoArtist, biography: "Mine" })).toBe(true);
            expect(await ArtistDAO.delete(db, "marco")).toBe(true);
        }, HUGO);
    });
});

describe("following", () => {

    it("cannot be created on behalf of another user", async () => {
        await expect(sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            await setRLS(db, true);

            await FollowingDAO.insert(db, { follower: "oscar", followed: "hugo" });
        }, MARCO)).rejects.toThrow(RLS_ERROR);
    });

    it("can only be removed by the follower", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            await FollowingDAO.insert(db, { follower: "oscar", followed: "hugo" });
            await setRLS(db, true);

            expect(await FollowingDAO.delete(db, "oscar", "hugo")).toBe(false);
            await switchUser(db, OSCAR);
            expect(await FollowingDAO.delete(db, "oscar", "hugo")).toBe(true);
        }, MARCO);
    });
});

describe("posts", () => {

    it("cannot be created for another artist", async () => {
        await expect(sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            await ArtistDAO.insert(db, marcoArtist);
            await setRLS(db, true);

            await PostDAO.insert(db, post);
        }, MARCO)).rejects.toThrow(RLS_ERROR);
    });

    it("can only be edited by their owner", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ModerationDAO.insert(db, { username: "oscar", isAdmin: true, banned: false });
            await ArtistDAO.insert(db, hugoArtist);
            const id = await PostDAO.insert(db, post);
            await setRLS(db, true);

            expect(await PostDAO.update(db, { id, ...post, title: "Hacked" })).toBe(false);
            await switchUser(db, OSCAR);
            expect(await PostDAO.update(db, { id, ...post, title: "Moderated" })).toBe(false);
            await switchUser(db, HUGO);
            expect(await PostDAO.update(db, { id, ...post, title: "Renamed" })).toBe(true);
        }, MARCO);
    });

    it("cannot be handed over to another artist", async () => {
        await expect(sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            await ArtistDAO.insert(db, marcoArtist);
            const id = await PostDAO.insert(db, post);
            await setRLS(db, true);

            await PostDAO.update(db, { id, ...post, owner: "marco" });
        }, HUGO)).rejects.toThrow(RLS_ERROR);
    });

    it("can be deleted by their owner and by admins only", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ModerationDAO.insert(db, { username: "oscar", isAdmin: true, banned: false });
            await ArtistDAO.insert(db, hugoArtist);
            const first = await PostDAO.insert(db, post);
            const second = await PostDAO.insert(db, post);
            await setRLS(db, true);

            expect(await PostDAO.delete(db, first)).toBe(false);
            await switchUser(db, HUGO);
            expect(await PostDAO.delete(db, first)).toBe(true);
            await switchUser(db, OSCAR);
            expect(await PostDAO.delete(db, second)).toBe(true);
        }, MARCO);
    });
});

describe("venues", () => {

    it("can be added by any registered user", async () => {
        await sequence(async db => {
            await UserDAO.insert(db, marco);
            const id = await VenueDAO.insert(db, { name: "Plaza", coordinates: { latitude: 40, longitude: -3 } });
            expect(id).toEqual(expect.any(Number));
        }, MARCO);
    });

    it("cannot be changed or deleted, not even by admins", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await ModerationDAO.insert(db, { username: "oscar", isAdmin: true, banned: false });
            const sala = { name: "Sala", coordinates: { latitude: 41.6, longitude: -0.9 } };
            const id = await VenueDAO.insert(db, sala);
            await setRLS(db, true);

            expect(await VenueDAO.update(db, { id, ...sala, name: "Renamed" })).toBe(false);
            expect(await VenueDAO.delete(db, id)).toBe(false);
        }, OSCAR);
    });
});

describe("concerts", () => {

    it("cannot be added to someone else's post", async () => {
        await expect(sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, post);
            await setRLS(db, true);

            await ConcertDAO.insert(db, { ...concert, post: postId });
        }, MARCO)).rejects.toThrow(RLS_ERROR);
    });

    it("can only be edited and deleted by the owner of their post", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, post);
            const id = await ConcertDAO.insert(db, { ...concert, post: postId });
            await setRLS(db, true);

            expect(await ConcertDAO.update(db, { id, post: postId, ...concert, minPrice: 0 })).toBe(false);
            expect(await ConcertDAO.delete(db, id)).toBe(false);

            await switchUser(db, HUGO);
            expect(await ConcertDAO.update(db, { id, post: postId, ...concert, minPrice: 0 })).toBe(true);
            expect(await ConcertDAO.delete(db, id)).toBe(true);
        }, MARCO);
    });

    it("cannot be moved to someone else's post", async () => {
        await expect(sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            await ArtistDAO.insert(db, marcoArtist);
            const hugoPost = await PostDAO.insert(db, post);
            const marcoPost = await PostDAO.insert(db, { ...post, owner: "marco" });
            const id = await ConcertDAO.insert(db, { ...concert, post: hugoPost });
            await setRLS(db, true);

            await ConcertDAO.update(db, { id, ...concert, post: marcoPost });
        }, HUGO)).rejects.toThrow(RLS_ERROR);
    });
});

describe("likes", () => {

    it("cannot be given on behalf of another user", async () => {
        await expect(sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, post);
            await setRLS(db, true);

            await LikeDAO.insert(db, { liker: "hugo", liked: postId });
        }, MARCO)).rejects.toThrow(RLS_ERROR);
    });

    it("can only be removed by the liker", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, post);
            await LikeDAO.insert(db, { liker: "oscar", liked: postId });
            await setRLS(db, true);

            expect(await LikeDAO.delete(db, "oscar", postId)).toBe(false);
            await switchUser(db, OSCAR);
            expect(await LikeDAO.delete(db, "oscar", postId)).toBe(true);
        }, MARCO);
    });
});

describe("comments", () => {

    it("cannot be written on behalf of another user", async () => {
        await expect(sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, post);
            await setRLS(db, true);

            await CommentDAO.insert(db, { author: "oscar", post: postId, content: "Fake", parent: null });
        }, MARCO)).rejects.toThrow(RLS_ERROR);
    });

    it("cannot be written on posts with comments disabled", async () => {
        await expect(sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, { ...post, commentsEnabled: false });
            await setRLS(db, true);

            await CommentDAO.insert(db, { author: "marco", post: postId, content: "Hi", parent: null });
        }, MARCO)).rejects.toThrow(RLS_ERROR);
    });

    it("can only be edited by their author", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ModerationDAO.insert(db, { username: "oscar", isAdmin: true, banned: false });
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, post);
            const oscarComment = await CommentDAO.insert(db, { author: "oscar", post: postId, content: "See you!", parent: null });
            const hugoReply = await CommentDAO.insert(db, { author: "hugo", post: postId, content: "Thanks!", parent: oscarComment });
            await setRLS(db, true);

            expect(await CommentDAO.updateContent(db, oscarComment, "Hacked")).toBe(false);
            await switchUser(db, OSCAR);
            expect(await CommentDAO.updateContent(db, hugoReply, "Moderated")).toBe(false);
            expect(await CommentDAO.updateContent(db, oscarComment, "Edited")).toBe(true);
        }, MARCO);
    });

    it("can be deleted by their author and by admins only", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ModerationDAO.insert(db, { username: "oscar", isAdmin: true, banned: false });
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, post);
            const first = await CommentDAO.insert(db, { author: "hugo", post: postId, content: "One", parent: null });
            const second = await CommentDAO.insert(db, { author: "hugo", post: postId, content: "Two", parent: null });
            await setRLS(db, true);

            expect(await CommentDAO.delete(db, first)).toBe(false);
            await switchUser(db, HUGO);
            expect(await CommentDAO.delete(db, first)).toBe(true);
            await switchUser(db, OSCAR);
            expect(await CommentDAO.delete(db, second)).toBe(true);
        }, MARCO);
    });
});

describe("post mentions", () => {

    it("can only be added by the owner of the post", async () => {
        await expect(sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            await ArtistDAO.insert(db, marcoArtist);
            const postId = await PostDAO.insert(db, post);
            await setRLS(db, true);

            await PostMentionDAO.insert(db, { post: postId, mentioned: "marco" });
        }, MARCO)).rejects.toThrow(RLS_ERROR);
    });

    it("can only be removed by the owner of the post", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            await ArtistDAO.insert(db, marcoArtist);
            const postId = await PostDAO.insert(db, post);
            await PostMentionDAO.insert(db, { post: postId, mentioned: "marco" });
            await setRLS(db, true);

            expect(await PostMentionDAO.delete(db, postId, "marco")).toBe(false);
            await switchUser(db, HUGO);
            expect(await PostMentionDAO.delete(db, postId, "marco")).toBe(true);
        }, MARCO);
    });
});

describe("reports", () => {

    it("cannot be made on behalf of another user", async () => {
        await expect(sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await setRLS(db, true);

            await ReportDAO.insert(db, { ...report, reporter: "oscar", account: "hugo" });
        }, MARCO)).rejects.toThrow(RLS_ERROR);
    });

    it("are only visible to their reporter and to admins", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ModerationDAO.insert(db, { username: "oscar", isAdmin: true, banned: false });
            await setRLS(db, true);

            const id = await ReportDAO.insert(db, { ...report, account: "hugo" });
            expect(await ReportDAO.findById(db, id)).not.toBeNull();

            await switchUser(db, HUGO);
            expect(await ReportDAO.findById(db, id)).toBeNull();
            expect(await ReportDAO.findAll(db)).toEqual([]);

            await switchUser(db, null);
            expect(await ReportDAO.findAll(db)).toEqual([]);

            await switchUser(db, OSCAR);
            expect((await ReportDAO.findAll(db)).map(r => r.id)).toEqual([id]);
        }, MARCO);
    });

    it("can be deleted by their reporter and by admins only", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ModerationDAO.insert(db, { username: "oscar", isAdmin: true, banned: false });
            await setRLS(db, true);

            const first = await ReportDAO.insert(db, { ...report, account: "hugo" });
            const second = await ReportDAO.insert(db, { ...report, account: "oscar" });

            await switchUser(db, HUGO);
            expect(await ReportDAO.delete(db, first)).toBe(false);

            await switchUser(db, MARCO);
            expect(await ReportDAO.delete(db, first)).toBe(true);

            await switchUser(db, OSCAR);
            expect(await ReportDAO.delete(db, second)).toBe(true);
        }, MARCO);
    });
});

describe("been", () => {

    it("cannot be marked on behalf of another user", async () => {
        await expect(sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, post);
            const concertId = await ConcertDAO.insert(db, { ...concert, post: postId });
            await setRLS(db, true);

            await BeenDAO.insert(db, { who: "hugo", concert: concertId, rating: 5 });
        }, MARCO)).rejects.toThrow(RLS_ERROR);
    });

    it("can only be rated and removed by its user", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, post);
            const concertId = await ConcertDAO.insert(db, { ...concert, post: postId });
            await BeenDAO.insert(db, { who: "oscar", concert: concertId, rating: 5 });
            await setRLS(db, true);

            expect(await BeenDAO.updateRating(db, "oscar", concertId, 0)).toBe(false);
            expect(await BeenDAO.delete(db, "oscar", concertId)).toBe(false);

            await switchUser(db, OSCAR);
            expect(await BeenDAO.updateRating(db, "oscar", concertId, 4)).toBe(true);
            expect(await BeenDAO.delete(db, "oscar", concertId)).toBe(true);
        }, MARCO);
    });
});

describe("wanna_go", () => {

    it("cannot be marked on behalf of another user", async () => {
        await expect(sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, post);
            const concertId = await ConcertDAO.insert(db, { ...concert, post: postId });
            await setRLS(db, true);

            await WannaGoDAO.insert(db, { who: "hugo", concert: concertId });
        }, MARCO)).rejects.toThrow(RLS_ERROR);
    });

    it("can only be removed by its user", async () => {
        await sequence(async db => {
            await setRLS(db, false);
            await UserDAO.insert(db, oscar);
            await UserDAO.insert(db, hugo);
            await UserDAO.insert(db, marco);
            await ArtistDAO.insert(db, hugoArtist);
            const postId = await PostDAO.insert(db, post);
            const concertId = await ConcertDAO.insert(db, { ...concert, post: postId });
            await WannaGoDAO.insert(db, { who: "oscar", concert: concertId });
            await setRLS(db, true);

            expect(await WannaGoDAO.delete(db, "oscar", concertId)).toBe(false);
            await switchUser(db, OSCAR);
            expect(await WannaGoDAO.delete(db, "oscar", concertId)).toBe(true);
        }, MARCO);
    });
});
