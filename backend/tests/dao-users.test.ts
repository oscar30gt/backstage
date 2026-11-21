// Calls every UserDAO method, as the app does (backstage_dev on sisinf_dev), and checks the result.

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import {
    HUGO, MARCO, NEWCOMER, givenArtists, givenFollows, givenUsers, hugo, hugoArtist, marco, marcoArtist, oscar,
} from "./utils/sample-data.ts";
import { Database, type Transaction } from "../src/persistence/database.ts";
import { InvalidValueError, MissingValueError } from "../src/persistence/errors.ts";
import { UserDAO, type UserVO } from "../src/persistence/tables/users.ts";

const testDb = useTestDatabase(import.meta.url);

const tx = <T>(work: (t: Transaction) => Promise<T>): Promise<T> => Database.transaction(work);

const usernames = (users: UserVO[]): string[] => users.map(u => u.username);

/** Every user, in a single page */
const everyone = (t: Transaction, includeBanned = false): Promise<UserVO[]> =>
    UserDAO.search(t, { query: null, limit: 100, after: null }, includeBanned);

describe("reads", () => {

    it("finds a user by username, with every column mapped", async () => {
        const full: UserVO = {
            ...hugo, settings: { theme: "dark" }, artistRequestDate: new Date("2026-10-30T08:00:00.000Z"),
            artistRequestPending: true, isAdmin: true,
        };
        await givenUsers(full);
        expect(await tx(t => UserDAO.findByUsername(t, "hugo"))).toEqual({ ...full, blocksViewer: false });
    });

    it("finds a user by its Supabase Auth account", async () => {
        await givenUsers(hugo, marco);
        expect(await tx(t => UserDAO.findByAuthId(t, MARCO))).toEqual(marco);
    });

    it("returns null for a missing user", async () => {
        await givenUsers(hugo);
        expect(await tx(t => UserDAO.findByUsername(t, "nobody"))).toBeNull();
        expect(await tx(t => UserDAO.findByAuthId(t, NEWCOMER))).toBeNull();
    });

    it("finds the users with the given usernames, leaving out missing and banned ones", async () => {
        await givenUsers(oscar, marco, hugo);
        await tx(t => UserDAO.setBanned(t, "marco", true));
        const found = await tx(t => UserDAO.findAllByUsername(t, ["oscar", "marco", "hugo", "nobody"]));
        expect(usernames(found).sort()).toEqual(["hugo", "oscar"]);
        expect(await tx(t => UserDAO.findAllByUsername(t, []))).toEqual([]);
    });

    it("lists every user sorted by username when there is no query", async () => {
        await givenUsers(oscar, marco, hugo);
        expect(usernames(await tx(t => everyone(t)))).toEqual(["hugo", "marco", "oscar"]);
    });

    it("searches by username or name, ignoring case and taking wildcards literally", async () => {
        await givenUsers(oscar, marco, hugo);
        const search = (query: string) => tx(async t => usernames(await UserDAO.search(t, { query, limit: 10, after: null })));

        expect(await search("NCHEZ")).toEqual(["hugo"]);
        expect(await search("ma")).toEqual(["marco", "oscar"]);
        expect(await search("OSC")).toEqual(["oscar"]);
        expect(await search("nobody")).toEqual([]);
        expect(await search("%")).toEqual([]);
        expect(await search("_")).toEqual([]);
    });

    it("limits the page and starts it after a username", async () => {
        await givenUsers(oscar, marco, hugo);
        expect(usernames(await tx(t => UserDAO.search(t, { query: null, limit: 2, after: null })))).toEqual(["hugo", "marco"]);
        expect(await tx(t => UserDAO.search(t, { query: null, limit: 2, after: "marco" }))).toEqual([{ ...oscar, relationDate: null, blocksViewer: false }]);
    });

    it("filters the search by ban, without showing hidden users", async () => {
        await givenUsers(oscar, { ...marco, isBanned: true });
        const search = (banned: boolean | undefined, includeBanned: boolean) =>
            tx(async t => usernames(await UserDAO.search(t, { query: null, limit: 10, after: null, isBanned: banned }, includeBanned)));

        expect(await search(undefined, true)).toEqual(["marco", "oscar"]);
        expect(await search(true, true)).toEqual(["marco"]);
        expect(await search(false, true)).toEqual(["oscar"]);
        expect(await search(undefined, false)).toEqual(["oscar"]);
        expect(await search(true, false)).toEqual([]);
        expect(await search(false, false)).toEqual(["oscar"]);
    });

    it("hides banned users unless includeBanned is true", async () => {
        await givenUsers(oscar, { ...hugo, isBanned: true });
        await tx(async t => {
            expect(await UserDAO.findByUsername(t, "hugo")).toBeNull();
            expect(usernames(await everyone(t))).toEqual(["oscar"]);

            expect(await UserDAO.findByUsername(t, "hugo", true)).toEqual({ ...hugo, isBanned: true, blocksViewer: false });
            expect(usernames(await everyone(t, true))).toEqual(["hugo", "oscar"]);
        });
    });

    it("finds banned users by auth id", async () => {
        await givenUsers({ ...hugo, isBanned: true });
        expect(await tx(t => UserDAO.findByAuthId(t, HUGO))).toEqual({ ...hugo, isBanned: true });
    });

    it("lists only the followers of an artist", async () => {
        await givenUsers(oscar, hugo, marco);
        await givenArtists(hugoArtist, marcoArtist);
        await givenFollows(["oscar", "hugo"], ["marco", "hugo"], ["oscar", "marco"]);
        const followers = (artist: string) =>
            tx(async t => usernames(await UserDAO.search(t, { query: null, limit: 10, after: null, follows: artist })));
        expect(await followers("hugo")).toEqual(["marco", "oscar"]);
        expect(await followers("marco")).toEqual(["oscar"]);
        expect(await followers("oscar")).toEqual([]);
    });

    it("lists only the artists followed by a user", async () => {
        await givenUsers(oscar, hugo, marco);
        await givenArtists(hugoArtist, marcoArtist);
        await givenFollows(["oscar", "marco"], ["hugo", "marco"], ["marco", "hugo"]);
        const followed = (follower: string) =>
            tx(async t => usernames(await UserDAO.search(t, { query: null, limit: 10, after: null, followedBy: follower })));
        expect(await followed("oscar")).toEqual(["marco"]);
        expect(await followed("marco")).toEqual(["hugo"]);
        expect(await followed("nobody")).toEqual([]);
    });

    it("says when the relation of the filter started", async () => {
        await givenUsers(oscar, hugo);
        await givenArtists(hugoArtist);
        await givenFollows(["oscar", "hugo"]);
        const [followedAt] = (await testDb.admin.query<{ date: Date }>(`SELECT creation_date AS date FROM sisinf_dev.following`)).rows;
        const relationDates = (filter: { follows?: string; followedBy?: string }) =>
            tx(async t => (await UserDAO.search(t, { query: null, limit: 10, after: null, ...filter })).map(u => [u.username, u.relationDate]));
        expect(await relationDates({ follows: "hugo" })).toEqual([["oscar", followedAt!.date]]);
        expect(await relationDates({ followedBy: "oscar" })).toEqual([["hugo", followedAt!.date]]);
        expect(await relationDates({})).toEqual([["hugo", null], ["oscar", null]]);
    });

    it("filters by pending artist request, saying when it was made", async () => {
        const date = new Date("2026-10-30T08:00:00.000Z");
        await givenUsers(oscar, { ...hugo, artistRequestDate: date, artistRequestPending: true }, { ...marco, artistRequestDate: date });
        const search = (pendingRequest: boolean) =>
            tx(async t => (await UserDAO.search(t, { query: null, limit: 10, after: null, pendingRequest })).map(u => [u.username, u.relationDate]));
        expect(await search(true)).toEqual([["hugo", date]]);
        expect(await search(false)).toEqual([["marco", null], ["oscar", null]]);
        expect(await tx(t => UserDAO.count(t, { query: null, pendingRequest: true }))).toBe(1);
    });

    it("counts the users that match the filter on every page, without showing hidden users", async () => {
        await givenUsers(oscar, hugo, { ...marco, isBanned: true });
        await givenArtists(hugoArtist);
        await givenFollows(["oscar", "hugo"], ["marco", "hugo"]);
        await tx(async t => {
            expect(await UserDAO.count(t, { query: null })).toBe(2);
            expect(await UserDAO.count(t, { query: null }, true)).toBe(3);
            expect(await UserDAO.count(t, { query: "MA" }, true)).toBe(2);
            expect(await UserDAO.count(t, { query: null, isBanned: true }, true)).toBe(1);
            expect(await UserDAO.count(t, { query: null, follows: "hugo" })).toBe(1);
            expect(await UserDAO.count(t, { query: null, followedBy: "oscar" })).toBe(1);
            expect(await UserDAO.count(t, { query: "nobody" })).toBe(0);
        });
    });
});

describe("writes", () => {

    it("inserts a user, with the database defaults for the fields not given", async () => {
        expect(await tx(t => UserDAO.insert(t, { username: "marco", name: marco.name, avatarUrl: null, authId: MARCO }))).toBe(true);
        expect(await tx(t => UserDAO.findByUsername(t, "marco"))).toEqual({ ...marco, blocksViewer: false });
    });

    it("does not insert a repeated username or Supabase Auth account, saying so", async () => {
        await givenUsers(hugo);
        expect(await tx(t => UserDAO.insert(t, { ...marco, username: "hugo" }))).toBe(false);
        expect(await tx(t => UserDAO.insert(t, { ...marco, authId: HUGO }))).toBe(false);
    });

    it("leaves the transaction usable after a duplicate", async () => {
        await givenUsers(hugo);
        await tx(async t => {
            expect(await UserDAO.insert(t, hugo)).toBe(false);
            expect(await UserDAO.insert(t, marco)).toBe(true);
        });
        expect(await tx(t => UserDAO.findByUsername(t, "marco"))).not.toBeNull();
    });

    it("rejects usernames that are too short, too long or have other characters, with the database error", async () => {
        for (const username of ["ab", "a".repeat(31), "Hugo2", "with space", "dot.ted", "ñandú", ""]) {
            const insert = tx(t => UserDAO.insert(t, { ...marco, username }));
            await expect(insert).rejects.toMatchObject({ rule: "users_username_format" });
        }
    });

    it("rejects settings that are not an object", async () => {
        await expect(tx(t => UserDAO.insert(t, { ...marco, settings: 5 as unknown as {} })))
            .rejects.toMatchObject({ rule: "users_settings_size" });
    });

    it("updates only the given fields, and returns the user", async () => {
        await givenUsers(hugo);
        expect(await tx(t => UserDAO.update(t, "hugo", { name: "Hugo G." }))).toEqual({ ...hugo, name: "Hugo G." });
        expect(await tx(t => UserDAO.update(t, "hugo", { avatarUrl: null }))).toEqual({ ...hugo, name: "Hugo G.", avatarUrl: null });
        expect(await tx(t => UserDAO.update(t, "hugo", {}))).toEqual({ ...hugo, name: "Hugo G.", avatarUrl: null });
    });

    it("returns null when updating a missing user", async () => {
        expect(await tx(t => UserDAO.update(t, "nobody", { name: "Nobody" }))).toBeNull();
    });

    it("merges the first level keys of the settings", async () => {
        await givenUsers(hugo);
        await tx(t => UserDAO.update(t, "hugo", { settings: { theme: "dark", notifications: { email: true } } }));

        // A key sent replaces the stored one as a whole, and the rest are kept
        expect(await tx(t => UserDAO.update(t, "hugo", { settings: { notifications: { push: false } } })))
            .toEqual({ ...hugo, settings: { theme: "dark", notifications: { push: false } } });
    });

    it("rejects a name over 60 characters, a picture over 512 and settings over 4 KB, even when they grow by merging", async () => {
        await givenUsers(hugo);
        expect(await tx(t => UserDAO.update(t, "hugo", { name: "a".repeat(60) }))).not.toBeNull();
        await expect(tx(t => UserDAO.update(t, "hugo", { name: "a".repeat(61) })))
            .rejects.toMatchObject({ rule: "users_name_length" });
        expect(await tx(t => UserDAO.update(t, "hugo", { avatarUrl: "a".repeat(512) }))).not.toBeNull();
        await expect(tx(t => UserDAO.update(t, "hugo", { avatarUrl: "a".repeat(513) })))
            .rejects.toMatchObject({ rule: "url_length" });

        await tx(t => UserDAO.update(t, "hugo", { settings: { a: "x".repeat(2500) } }));
        await expect(tx(t => UserDAO.update(t, "hugo", { settings: { b: "x".repeat(2500) } })))
            .rejects.toMatchObject({ rule: "users_settings_size" });
    });

    it("rejects emptying the name", async () => {
        await givenUsers(hugo);
        await expect(tx(t => UserDAO.update(t, "hugo", { name: null })))
            .rejects.toMatchObject({ field: "name" });
    });

    it("deletes a user", async () => {
        await givenUsers(hugo, marco);
        expect(await tx(t => UserDAO.delete(t, "hugo"))).toBe(true);
        expect(await tx(t => UserDAO.delete(t, "hugo"))).toBe(false);
        expect(usernames(await tx(t => everyone(t, true)))).toEqual(["marco"]);
    });
});

describe("moderation", () => {

    it("gives and removes the admin role", async () => {
        await givenUsers(oscar);
        expect(await tx(t => UserDAO.setAdmin(t, "oscar", true))).toBe(true);
        expect(await tx(t => UserDAO.findByUsername(t, "oscar"))).toEqual({ ...oscar, isAdmin: true, blocksViewer: false });
        expect(await tx(t => UserDAO.setAdmin(t, "oscar", false))).toBe(true);
        expect(await tx(t => UserDAO.findByUsername(t, "oscar"))).toEqual({ ...oscar, blocksViewer: false });
    });

    it("bans and unbans a user", async () => {
        await givenUsers(marco);
        expect(await tx(t => UserDAO.setBanned(t, "marco", true))).toBe(true);
        expect(await tx(t => UserDAO.findByUsername(t, "marco", true))).toEqual({ ...marco, isBanned: true, blocksViewer: false });
        expect(await tx(t => UserDAO.setBanned(t, "marco", false))).toBe(true);
        expect(await tx(t => UserDAO.findByUsername(t, "marco"))).toEqual({ ...marco, blocksViewer: false });
    });

    it("says when there is no such user", async () => {
        expect(await tx(t => UserDAO.setAdmin(t, "nobody", true))).toBe(false);
        expect(await tx(t => UserDAO.setBanned(t, "nobody", true))).toBe(false);
    });
});

describe("artist request", () => {

    it("sets the date and the status of the request together", async () => {
        await givenUsers(hugo);
        const date = new Date("2026-10-30T08:00:00.000Z");
        const request = async () => {
            const user = await tx(t => UserDAO.findByUsername(t, "hugo"));
            return { date: user!.artistRequestDate, pending: user!.artistRequestPending };
        };

        expect(await tx(t => UserDAO.setArtistRequest(t, "hugo", date, true))).toBe(true);
        expect(await request()).toEqual({ date, pending: true });
        expect(await tx(t => UserDAO.setArtistRequest(t, "hugo", date, false))).toBe(true);
        expect(await request()).toEqual({ date, pending: false });
        expect(await tx(t => UserDAO.setArtistRequest(t, "hugo", null, false))).toBe(true);
        expect(await request()).toEqual({ date: null, pending: false });
    });

    it("says when there is no such user", async () => {
        expect(await tx(t => UserDAO.setArtistRequest(t, "nobody", new Date(), true))).toBe(false);
    });

    it("rejects a pending request without date", async () => {
        await givenUsers(hugo);
        await expect(tx(t => UserDAO.setArtistRequest(t, "hugo", null, true)))
            .rejects.toMatchObject({ rule: "users_artist_request_pending" });
    });
});
