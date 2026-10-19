// Area 3: row level security works.
// Each test tries something as a given user and checks that the policies allow or block it.
//
// How RLS blocks things:
//   - SELECT, UPDATE and DELETE silently skip the rows the user cannot see or change:
//     the DAOs return null / [] / false.
//   - INSERT, and UPDATEs that would leave a row the user cannot own, throw RLS_ERROR.
//
// Every test is rolled back, so the seed data is always the same.

import { beforeAll, describe, expect, it } from "vitest";
import { RLS_ERROR, asAnonymous, asUser, switchUser } from "./utils/db.ts";
import { HUGO, MARCO, NEWCOMER, OSCAR, RLS_ROLE } from "./utils/constants.ts";
import { ArtistDAO } from "../src/tables/artists.ts";
import { BeenDAO } from "../src/tables/been.ts";
import { CommentDAO, type CommentVO } from "../src/tables/comments.ts";
import { ConcertDAO, type ConcertVO } from "../src/tables/concerts.ts";
import { FollowingDAO } from "../src/tables/following.ts";
import { LikeDAO } from "../src/tables/likes.ts";
import { ModerationDAO } from "../src/tables/moderation.ts";
import { PostMentionDAO } from "../src/tables/post_mentions.ts";
import { PostDAO, type PostVO } from "../src/tables/posts.ts";
import { ReportDAO, type ReportVO } from "../src/tables/reports.ts";
import { SettingsDAO } from "../src/tables/settings.ts";
import { UserDAO, type UserVO } from "../src/tables/users.ts";
import { VenueDAO, type VenueVO } from "../src/tables/venues.ts";
import { WannaGoDAO } from "../src/tables/wanna_go.ts";

// Seed rows, looked up once
let hugo: UserVO;
let live: PostVO;           // "Hugo en directo", by hugo
let tour: PostVO;           // "Gira de otoño", by hugo, mentions marco
let liveConcert: ConcertVO;
let oscarComment: CommentVO;
let hugoReply: CommentVO;
let venue: VenueVO;

beforeAll(async () => {
    await asAnonymous(async db => {
        hugo = (await UserDAO.findByUsername(db, "hugo"))!;
        const posts = await PostDAO.findAll(db);
        live = posts.find(p => p.title === "Hugo en directo")!;
        tour = posts.find(p => p.title === "Gira de otoño")!;
        [liveConcert] = await ConcertDAO.findByPost(db, live.id);
        const comments = await CommentDAO.findByPost(db, live.id);
        oscarComment = comments.find(c => c.author === "oscar")!;
        hugoReply = comments.find(c => c.author === "hugo")!;
        [venue] = await VenueDAO.findAll(db);
    });
});

/** A report from `reporter` about hugo's live post */
const reportBy = (reporter: string): Omit<ReportVO, "id" | "date"> =>
    ({ reporter, account: null, post: live.id, comment: null, concert: null, reason: "spam" });

/** A new post for `owner` */
const postBy = (owner: string): Omit<PostVO, "id"> => ({
    title: "New", description: null, bannerPic: null, themeColor: "#000000",
    genre: null, ageRating: null, commentsEnabled: true, owner,
});

describe("test role", () => {

    it("acts as a role that cannot bypass RLS", async () => {
        const role = await asAnonymous(db => db.queryOne(
            `SELECT current_user AS name, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user`
        ));
        expect(role).toEqual({ name: RLS_ROLE, rolsuper: false, rolbypassrls: false });
    });

    it("cannot change the structure", async () => {
        await expect(asAnonymous(db => db.exec(`DROP TABLE users CASCADE`))).rejects.toThrow(/must be owner/);
    });
});

describe("anonymous", () => {

    it("reads public data", async () => {
        await asAnonymous(async db => {
            expect(await UserDAO.findAll(db)).toHaveLength(3);
            expect(await PostDAO.findAll(db)).toHaveLength(2);
            expect(await ModerationDAO.findAll(db)).toHaveLength(1);
            expect(await VenueDAO.findAll(db)).toHaveLength(2);
        });
    });

    it("does not see settings", async () => {
        expect(await asAnonymous(db => db.query(`SELECT * FROM settings`))).toEqual([]);
    });

    it("cannot sign up without a Supabase Auth user", async () => {
        await expect(asAnonymous(db => UserDAO.insert(db,
            { username: "ghost", name: "Ghost", profilePic: null, authId: NEWCOMER }
        ))).rejects.toThrow(RLS_ERROR);
    });

    it("cannot add venues", async () => {
        await expect(asAnonymous(db => VenueDAO.insert(db,
            { name: "Nowhere", coordinates: { latitude: 0, longitude: 0 } }
        ))).rejects.toThrow(RLS_ERROR);
    });

    it("cannot change or delete anything", async () => {
        await asAnonymous(async db => {
            expect(await UserDAO.update(db, { ...hugo, name: "Hacked" })).toBe(false);
            expect(await PostDAO.update(db, { ...live, title: "Hacked" })).toBe(false);
            expect(await PostDAO.delete(db, live.id)).toBe(false);
            expect(await CommentDAO.delete(db, oscarComment.id)).toBe(false);
            expect(await ModerationDAO.delete(db, "oscar")).toBe(false);
        });
    });
});

describe("users", () => {

    it("can only be created with your own Supabase Auth id", async () => {
        await expect(asUser(NEWCOMER, db => UserDAO.insert(db,
            { username: "impostor", name: "Impostor", profilePic: null, authId: "00000000-0000-0000-0000-000000000099" }
        ))).rejects.toThrow(RLS_ERROR);
    });

    it("can be edited and deleted by their owner", async () => {
        await asUser(HUGO, async db => {
            expect(await UserDAO.update(db, { ...hugo, name: "Hugo G." })).toBe(true);
            expect(await UserDAO.delete(db, "hugo")).toBe(true);
        });
    });

    it("cannot be edited or deleted by other users", async () => {
        await asUser(MARCO, async db => {
            expect(await UserDAO.update(db, { ...hugo, name: "Hacked" })).toBe(false);
            expect(await UserDAO.delete(db, "hugo")).toBe(false);
        });
    });

    it("cannot be edited or deleted by admins", async () => {
        await asUser(OSCAR, async db => {
            expect(await UserDAO.update(db, { ...hugo, name: "Moderated" })).toBe(false);
            expect(await UserDAO.delete(db, "hugo")).toBe(false);
        });
    });

    it("cannot be moved to another Supabase Auth id", async () => {
        await expect(asUser(HUGO, db => UserDAO.update(db,
            { ...hugo, authId: "00000000-0000-0000-0000-000000000099" }
        ))).rejects.toThrow(RLS_ERROR);
    });
});

describe("settings", () => {

    it("are only visible to their owner", async () => {
        expect(await asUser(HUGO, db => db.query(`SELECT owner FROM settings`))).toEqual([{ owner: "hugo" }]);
        expect(await asUser(HUGO, db => SettingsDAO.findByOwner(db, "marco"))).toBeNull();
    });

    it("cannot be created for another user", async () => {
        await expect(asUser(NEWCOMER, async db => {
            await UserDAO.insert(db, { username: "newbie", name: "New", profilePic: null, authId: NEWCOMER });
            await switchUser(db, HUGO);
            await SettingsDAO.insert(db, { owner: "newbie" });
        })).rejects.toThrow(RLS_ERROR);
    });
});

describe("moderation", () => {

    it("is visible to everyone", async () => {
        expect(await asAnonymous(db => ModerationDAO.isAdmin(db, "oscar"))).toBe(true);
        expect(await asUser(HUGO, db => ModerationDAO.findAll(db))).toHaveLength(1);
    });

    it("does not let users make themselves admin", async () => {
        await expect(asUser(HUGO, db => ModerationDAO.setAdmin(db, "hugo", true))).rejects.toThrow(RLS_ERROR);
        await expect(asUser(HUGO, db => ModerationDAO.insert(db,
            { username: "hugo", isAdmin: true, banned: false }
        ))).rejects.toThrow(RLS_ERROR);
    });

    it("does not let banned users unban themselves", async () => {
        await asUser(OSCAR, async db => {
            await ModerationDAO.setBanned(db, "hugo", true);
            await switchUser(db, HUGO);
            expect(await ModerationDAO.update(db, { username: "hugo", isAdmin: false, banned: false })).toBe(false);
            expect(await ModerationDAO.delete(db, "hugo")).toBe(false);
            expect(await ModerationDAO.isBanned(db, "hugo")).toBe(true);
        });
        await expect(asUser(OSCAR, async db => {
            await ModerationDAO.setBanned(db, "hugo", true);
            await switchUser(db, HUGO);
            await ModerationDAO.setBanned(db, "hugo", false);
        })).rejects.toThrow(RLS_ERROR);
    });

    it("does not let users change the admins", async () => {
        await asUser(MARCO, async db => {
            expect(await ModerationDAO.update(db, { username: "oscar", isAdmin: false, banned: true })).toBe(false);
            expect(await ModerationDAO.delete(db, "oscar")).toBe(false);
            expect(await ModerationDAO.isAdmin(db, "oscar")).toBe(true);
        });
    });

    it("lets admins ban, unban and name other admins", async () => {
        await asUser(OSCAR, async db => {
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
        });
    });
});

describe("artists", () => {

    it("cannot be created for another user", async () => {
        await expect(asUser(HUGO, db => ArtistDAO.insert(db,
            { username: "oscar", biography: null, genres: [], city: null }
        ))).rejects.toThrow(RLS_ERROR);
    });

    it("can only be edited and deleted by their owner", async () => {
        const marco = { username: "marco", biography: "Hacked", genres: [], city: null };
        await asUser(HUGO, async db => {
            expect(await ArtistDAO.update(db, marco)).toBe(false);
            expect(await ArtistDAO.delete(db, "marco")).toBe(false);
        });
        await asUser(MARCO, async db => {
            expect(await ArtistDAO.update(db, { ...marco, biography: "Mine" })).toBe(true);
        });
    });
});

describe("following", () => {

    it("cannot be created on behalf of another user", async () => {
        await expect(asUser(MARCO, db => FollowingDAO.insert(db, { follower: "oscar", followed: "marco" })))
            .rejects.toThrow(RLS_ERROR);
    });

    it("can only be removed by the follower", async () => {
        expect(await asUser(MARCO, db => FollowingDAO.delete(db, "oscar", "hugo"))).toBe(false);
        expect(await asUser(OSCAR, db => FollowingDAO.delete(db, "oscar", "hugo"))).toBe(true);
    });
});

describe("posts", () => {

    it("cannot be created for another artist", async () => {
        await expect(asUser(MARCO, db => PostDAO.insert(db, postBy("hugo")))).rejects.toThrow(RLS_ERROR);
    });

    it("can only be edited by their owner", async () => {
        expect(await asUser(MARCO, db => PostDAO.update(db, { ...live, title: "Hacked" }))).toBe(false);
        expect(await asUser(OSCAR, db => PostDAO.update(db, { ...live, title: "Moderated" }))).toBe(false);
        expect(await asUser(HUGO, db => PostDAO.update(db, { ...live, title: "Renamed" }))).toBe(true);
    });

    it("cannot be handed over to another artist", async () => {
        await expect(asUser(HUGO, db => PostDAO.update(db, { ...live, owner: "marco" }))).rejects.toThrow(RLS_ERROR);
    });

    it("can be deleted by their owner and by admins only", async () => {
        expect(await asUser(MARCO, db => PostDAO.delete(db, live.id))).toBe(false);
        expect(await asUser(HUGO, db => PostDAO.delete(db, live.id))).toBe(true);
        expect(await asUser(OSCAR, db => PostDAO.delete(db, live.id))).toBe(true);
    });
});

describe("venues", () => {

    it("can be added by any registered user", async () => {
        const id = await asUser(MARCO, db => VenueDAO.insert(db,
            { name: "Plaza", coordinates: { latitude: 40, longitude: -3 } }
        ));
        expect(id).toEqual(expect.any(Number));
    });

    it("cannot be changed or deleted, not even by admins", async () => {
        await asUser(OSCAR, async db => {
            expect(await VenueDAO.update(db, { ...venue, name: "Renamed" })).toBe(false);
            expect(await VenueDAO.delete(db, venue.id)).toBe(false);
        });
    });
});

describe("concerts", () => {

    it("cannot be added to someone else's post", async () => {
        await expect(asUser(MARCO, db => ConcertDAO.insert(db, { ...liveConcert, post: live.id })))
            .rejects.toThrow(RLS_ERROR);
    });

    it("can only be edited and deleted by the owner of their post", async () => {
        await asUser(MARCO, async db => {
            expect(await ConcertDAO.update(db, { ...liveConcert, minPrice: 0 })).toBe(false);
            expect(await ConcertDAO.delete(db, liveConcert.id)).toBe(false);
        });
        await asUser(HUGO, async db => {
            expect(await ConcertDAO.update(db, { ...liveConcert, minPrice: 0 })).toBe(true);
            expect(await ConcertDAO.delete(db, liveConcert.id)).toBe(true);
        });
    });

    it("cannot be moved to someone else's post", async () => {
        await expect(asUser(MARCO, async db => {
            const marcoPost = await PostDAO.insert(db, postBy("marco"));
            await switchUser(db, HUGO);
            await ConcertDAO.update(db, { ...liveConcert, post: marcoPost });
        })).rejects.toThrow(RLS_ERROR);
    });
});

describe("likes", () => {

    it("cannot be given on behalf of another user", async () => {
        await expect(asUser(MARCO, db => LikeDAO.insert(db, { liker: "hugo", liked: live.id })))
            .rejects.toThrow(RLS_ERROR);
    });

    it("can only be removed by the liker", async () => {
        expect(await asUser(MARCO, db => LikeDAO.delete(db, "oscar", live.id))).toBe(false);
        expect(await asUser(OSCAR, db => LikeDAO.delete(db, "oscar", live.id))).toBe(true);
    });
});

describe("comments", () => {

    it("cannot be written on behalf of another user", async () => {
        await expect(asUser(MARCO, db => CommentDAO.insert(db,
            { author: "oscar", post: live.id, content: "Fake", parent: null }
        ))).rejects.toThrow(RLS_ERROR);
    });

    it("cannot be written on posts with comments disabled", async () => {
        await expect(asUser(HUGO, async db => {
            await PostDAO.update(db, { ...live, commentsEnabled: false });
            await switchUser(db, MARCO);
            await CommentDAO.insert(db, { author: "marco", post: live.id, content: "Hi", parent: null });
        })).rejects.toThrow(RLS_ERROR);
    });

    it("can only be edited by their author", async () => {
        expect(await asUser(MARCO, db => CommentDAO.updateContent(db, oscarComment.id, "Hacked"))).toBe(false);
        expect(await asUser(OSCAR, db => CommentDAO.updateContent(db, hugoReply.id, "Moderated"))).toBe(false);
        expect(await asUser(OSCAR, db => CommentDAO.updateContent(db, oscarComment.id, "Edited"))).toBe(true);
    });

    it("can be deleted by their author and by admins only", async () => {
        expect(await asUser(MARCO, db => CommentDAO.delete(db, hugoReply.id))).toBe(false);
        expect(await asUser(HUGO, db => CommentDAO.delete(db, hugoReply.id))).toBe(true);
        expect(await asUser(OSCAR, db => CommentDAO.delete(db, hugoReply.id))).toBe(true);
    });
});

describe("post mentions", () => {

    it("can only be added by the owner of the post", async () => {
        await expect(asUser(MARCO, db => PostMentionDAO.insert(db, { post: live.id, mentioned: "marco" })))
            .rejects.toThrow(RLS_ERROR);
    });

    it("can only be removed by the owner of the post", async () => {
        expect(await asUser(MARCO, db => PostMentionDAO.delete(db, tour.id, "marco"))).toBe(false);
        expect(await asUser(HUGO, db => PostMentionDAO.delete(db, tour.id, "marco"))).toBe(true);
    });
});

describe("reports", () => {

    it("cannot be made on behalf of another user", async () => {
        await expect(asUser(MARCO, db => ReportDAO.insert(db, reportBy("oscar")))).rejects.toThrow(RLS_ERROR);
    });

    it("are only visible to their reporter and to admins", async () => {
        await asUser(MARCO, async db => {
            const id = await ReportDAO.insert(db, reportBy("marco"));
            expect(await ReportDAO.findById(db, id)).not.toBeNull();

            await switchUser(db, HUGO);
            expect(await ReportDAO.findById(db, id)).toBeNull();
            expect(await ReportDAO.findAll(db)).toEqual([]);

            await switchUser(db, null);
            expect(await ReportDAO.findAll(db)).toEqual([]);

            await switchUser(db, OSCAR);
            expect((await ReportDAO.findAll(db)).map(r => r.id)).toEqual([id]);
        });
    });

    it("cannot be handed over to another user", async () => {
        await expect(asUser(MARCO, async db => {
            const id = await ReportDAO.insert(db, reportBy("marco"));
            await db.exec(`UPDATE reports SET reporter = 'oscar' WHERE id = $1`, [id]);
        })).rejects.toThrow(RLS_ERROR);
    });

    it("can be changed by their reporter and by admins only", async () => {
        await asUser(MARCO, async db => {
            const id = await ReportDAO.insert(db, reportBy("marco"));
            const update = `UPDATE reports SET reason = $2 WHERE id = $1`;
            expect(await db.exec(update, [id, "mine"])).toBe(1);

            await switchUser(db, HUGO);
            expect(await db.exec(update, [id, "hacked"])).toBe(0);

            await switchUser(db, OSCAR);
            expect(await db.exec(update, [id, "moderated"])).toBe(1);
        });
    });

    it("can be deleted by their reporter and by admins only", async () => {
        await asUser(MARCO, async db => {
            const first = await ReportDAO.insert(db, reportBy("marco"));
            const second = await ReportDAO.insert(db, { ...reportBy("marco"), post: tour.id });

            await switchUser(db, HUGO);
            expect(await ReportDAO.delete(db, first)).toBe(false);

            await switchUser(db, MARCO);
            expect(await ReportDAO.delete(db, first)).toBe(true);

            await switchUser(db, OSCAR);
            expect(await ReportDAO.delete(db, second)).toBe(true);
        });
    });
});

describe("been", () => {

    it("cannot be marked on behalf of another user", async () => {
        await expect(asUser(MARCO, db => BeenDAO.insert(db, { who: "hugo", concert: liveConcert.id, rating: 5 })))
            .rejects.toThrow(RLS_ERROR);
    });

    it("can only be rated and removed by its user", async () => {
        await asUser(MARCO, async db => {
            expect(await BeenDAO.updateRating(db, "oscar", liveConcert.id, 0)).toBe(false);
            expect(await BeenDAO.delete(db, "oscar", liveConcert.id)).toBe(false);
        });
        await asUser(OSCAR, async db => {
            expect(await BeenDAO.updateRating(db, "oscar", liveConcert.id, 4)).toBe(true);
            expect(await BeenDAO.delete(db, "oscar", liveConcert.id)).toBe(true);
        });
    });
});

describe("wanna_go", () => {

    it("cannot be marked on behalf of another user", async () => {
        await expect(asUser(MARCO, db => WannaGoDAO.insert(db, { who: "hugo", concert: liveConcert.id })))
            .rejects.toThrow(RLS_ERROR);
    });

    it("can only be removed by its user", async () => {
        const [concert] = await asAnonymous(db => WannaGoDAO.findByUser(db, "oscar"));
        expect(await asUser(MARCO, db => WannaGoDAO.delete(db, "oscar", concert.concert))).toBe(false);
        expect(await asUser(OSCAR, db => WannaGoDAO.delete(db, "oscar", concert.concert))).toBe(true);
    });
});
