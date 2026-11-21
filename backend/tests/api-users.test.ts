// The Users section of API_REFERENCE.md: sign up, profiles, search and username availability.

import { describe, expect, it, vi } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { account, moderated, profile, startApi } from "./utils/api.ts";
import {
    HUGO, MARCO, NEWCOMER, OSCAR, admin, givenArtists, givenUsers, hugo, hugoArtist, marco, oscar, readUser, readWeights,
} from "./utils/sample-data.ts";
import { Database } from "../src/persistence/database.ts";
import { ArtistDAO } from "../src/persistence/tables/artists.ts";
import { GenreAffinityDAO, OTHER_GENRE_WEIGHT } from "../src/persistence/tables/genre_affinity.ts";
import { deleteSupabaseFolder, deleteSupabaseUser } from "./utils/supabase-mock.ts";

vi.mock("../src/lib/supabase.ts", () => import("./utils/supabase-mock.ts"));

useTestDatabase(import.meta.url);
const request = startApi();

describe("POST /users (sign up)", () => {

    const body = { username: "newbie", name: "New User", genres: ["Rock", "Indie", "Pop"] };

    /** The rows of the genre map of a user */
    const genreRows = (username: string) => Database.transaction(t => GenreAffinityDAO.findByUsername(t, username));

    it("creates the profile of the account, with the defaults", async () => {
        const res = await request("POST", "/users", { token: NEWCOMER, body });
        expect(res).toEqual({ status: 201, body: { user: { username: "newbie", name: "New User", avatarUrl: null } } });
        expect(await readUser("newbie")).toEqual({
            username: "newbie", name: "New User", avatarUrl: null, authId: NEWCOMER,
            settings: {}, artistRequestDate: null, artistRequestPending: false, isAdmin: false, isBanned: false,
        });
    });

    it("creates the genre map of the user: 25 for each favorite, the other 19 share 25", async () => {
        await request("POST", "/users", { token: NEWCOMER, body });
        const weights = await readWeights("newbie");
        expect(Object.keys(weights)).toHaveLength(22);
        for (const [genre, weight] of Object.entries(weights)) {
            expect(weight, genre).toBeCloseTo(body.genres.includes(genre) ? 25 : OTHER_GENRE_WEIGHT, 4);
        }
        expect(Object.values(weights).reduce((sum, weight) => sum + weight, 0)).toBeCloseTo(100, 3);
    });

    it("saves the genres as sent", async () => {
        await request("POST", "/users", { token: NEWCOMER, body: { ...body, genres: ["Hip-Hop", "R&B", "K-Pop"] } });
        const weights = await readWeights("newbie");
        expect([weights["Hip-Hop"], weights["R&B"], weights["K-Pop"]]).toEqual([25, 25, 25]);
    });

    it("answers 400 unless genres are 3 different genres of the app", async () => {
        const COUNT = { error: "genres must be a list of 3 genres" };
        for (const genres of [undefined, "Rock", ["Rock", "Pop"], ["Rock", "Pop", "Jazz", "Soul"], ["Rock", "Rock", "Pop"], ["Rock", "Pop", 5], ["Rock", "Pop", " "]]) {
            expect(await request("POST", "/users", { token: NEWCOMER, body: { ...body, genres } }), JSON.stringify(genres))
                .toEqual({ status: 400, body: COUNT });
        }
        for (const [genre, error] of [["trap", "trap"], ["jazz", "jazz"], [" Jazz", " Jazz"]]) {
            expect(await request("POST", "/users", { token: NEWCOMER, body: { ...body, genres: ["Rock", "Pop", genre] } }), genre)
                .toEqual({ status: 400, body: { error: `Unknown genre: ${error} (in genres)` } });
        }
        expect(await readUser("newbie")).toBeNull();
    });

    it("saves the avatar URL", async () => {
        const res = await request("POST", "/users", { token: NEWCOMER, body: { ...body, avatarUrl: "https://example.com/new.png" } });
        expect(res.body.user.avatarUrl).toBe("https://example.com/new.png");
    });

    it("answers 400 if a field is missing or not valid", async () => {
        for (const invalid of [{ name: "New" }, { username: "newbie" }, { ...body, name: " " }, { ...body, avatarUrl: "" }, { ...body, avatarUrl: 5 }]) {
            expect((await request("POST", "/users", { token: NEWCOMER, body: invalid })).status, JSON.stringify(invalid)).toBe(400);
        }
        expect(await readUser("newbie")).toBeNull();
    });

    it("answers 400 with the rule a field breaks", async () => {
        const errors = async (changes: object) => (await request("POST", "/users", { token: NEWCOMER, body: { ...body, ...changes } })).body;
        expect(await errors({ username: "New User" })).toEqual({ error: expect.stringMatching(/^Invalid username/) });
        expect(await errors({ name: "a".repeat(61) })).toEqual({ error: "name must be at most 60 characters" });
        expect(await errors({ avatarUrl: "a".repeat(513) })).toEqual({ error: "URLs must be at most 512 characters" });
    });

    it("answers 401 without token or with an invalid one", async () => {
        expect((await request("POST", "/users", { body })).status).toBe(401);
        expect((await request("POST", "/users", { token: "invalid", body })).status).toBe(401);
    });

    it("answers 409 if the username is taken, or the account already signed up", async () => {
        await givenUsers(hugo);
        expect((await request("POST", "/users", { token: NEWCOMER, body: { ...body, username: "hugo" } })).status).toBe(409);
        expect((await request("POST", "/users", { token: HUGO, body })).status).toBe(409);
        // The user could not be created, so it has no genres
        expect(await genreRows("newbie")).toEqual([]);
        expect(await genreRows("hugo")).toEqual([]);
    });
});

describe("GET /users/:username", () => {

    it("returns the public profile to anyone", async () => {
        await givenUsers(hugo, marco);
        const user = { ...profile(hugo), settings: {} };
        expect(await request("GET", "/users/hugo")).toEqual({ status: 200, body: { user } });
        expect(await request("GET", "/users/hugo", { token: MARCO })).toEqual({ status: 200, body: { user } });
    });

    it("returns only the public settings saved, also to admins", async () => {
        await givenUsers(admin, { ...hugo, settings: { showFollowing: false, theme: "dark" } });
        const settings = { showFollowing: false };
        expect((await request("GET", "/users/hugo")).body.user.settings).toEqual(settings);
        expect((await request("GET", "/users/hugo", { token: OSCAR })).body.user.settings).toEqual(settings);
    });

    it("adds the moderation flags for admins", async () => {
        await givenUsers(admin, hugo);
        expect((await request("GET", "/users/hugo", { token: OSCAR })).body).toEqual({ user: { ...moderated(hugo), settings: {} } });
    });

    it("finds banned users only for admins", async () => {
        const banned = { ...hugo, isBanned: true };
        await givenUsers(admin, banned, marco);
        expect((await request("GET", "/users/hugo")).status).toBe(404);
        expect((await request("GET", "/users/hugo", { token: MARCO })).status).toBe(404);
        expect(await request("GET", "/users/hugo", { token: OSCAR })).toEqual({ status: 200, body: { user: { ...moderated(banned), settings: {} } } });
    });

    it("rejects banned admins with 403", async () => {
        await givenUsers({ ...admin, isBanned: true }, hugo);
        expect(await request("GET", "/users/hugo", { token: OSCAR })).toEqual({ status: 403, body: { error: "Your account is banned" } });
    });

    it("answers 401 with an invalid token", async () => {
        await givenUsers(hugo);
        expect((await request("GET", "/users/hugo", { token: "invalid" })).status).toBe(401);
    });

    it("answers 404 if there is no such user", async () => {
        expect(await request("GET", "/users/nobody")).toEqual({ status: 404, body: { error: "User not found" } });
    });
});

describe("GET /users/me", () => {

    it("returns the account of the token", async () => {
        const user = { ...hugo, settings: { theme: "dark" } };
        await givenUsers(user);
        expect(await request("GET", "/users/me", { token: HUGO })).toEqual({ status: 200, body: { user: account(user) } });
    });

    it("says whether the user is an artist", async () => {
        await givenUsers(hugo);
        await givenArtists(hugoArtist);
        expect(await request("GET", "/users/me", { token: HUGO })).toEqual({ status: 200, body: { user: account(hugo, true) } });
    });

    it("answers 401 without token or with an invalid one", async () => {
        expect((await request("GET", "/users/me")).status).toBe(401);
        expect((await request("GET", "/users/me", { token: "invalid" })).status).toBe(401);
    });

    it("answers 403 to banned users", async () => {
        await givenUsers({ ...hugo, isBanned: true });
        expect((await request("GET", "/users/me", { token: HUGO })).status).toBe(403);
    });

    it("answers 404 if the account has not signed up", async () => {
        expect((await request("GET", "/users/me", { token: NEWCOMER })).status).toBe(404);
    });
});

describe("PATCH /users/me", () => {

    it("changes only the fields sent", async () => {
        await givenUsers(hugo);
        expect((await request("PATCH", "/users/me", { token: HUGO, body: { name: "Hugo G." } })).body)
            .toEqual({ user: account({ ...hugo, name: "Hugo G." }) });
        expect((await request("PATCH", "/users/me", { token: HUGO, body: { avatarUrl: null } })).body)
            .toEqual({ user: account({ ...hugo, name: "Hugo G.", avatarUrl: null }) });
    });

    it("does not change the settings", async () => {
        const user = { ...hugo, settings: { theme: "dark" } };
        await givenUsers(user);
        const res = await request("PATCH", "/users/me", { token: HUGO, body: { name: "Hugo G.", settings: { theme: "light" } } });
        expect(res.body.user.settings).toEqual({ theme: "dark" });
    });

    it("answers 400 if no field is sent, or one is not valid", async () => {
        await givenUsers(hugo);
        const invalid = [
            {}, { name: "" }, { name: null }, { name: "a".repeat(61) }, { avatarUrl: "" }, { avatarUrl: "a".repeat(513) },
            { settings: { theme: "light" } },
        ];
        for (const body of invalid) {
            expect((await request("PATCH", "/users/me", { token: HUGO, body })).status, JSON.stringify(body).slice(0, 40)).toBe(400);
        }
        expect(await readUser("hugo")).toEqual(hugo);
    });

    it("answers 401 without token", async () => {
        expect((await request("PATCH", "/users/me", { body: { name: "Hugo" } })).status).toBe(401);
    });

    it("answers 403 to banned users, without changing them", async () => {
        const banned = { ...hugo, isBanned: true };
        await givenUsers(banned);
        expect((await request("PATCH", "/users/me", { token: HUGO, body: { name: "Hugo G." } })).status).toBe(403);
        expect(await readUser("hugo")).toEqual(banned);
    });

    it("answers 404 if the account has not signed up", async () => {
        expect((await request("PATCH", "/users/me", { token: NEWCOMER, body: { name: "New" } })).status).toBe(404);
    });
});

describe("GET /users/me/settings", () => {

    it("returns all the settings", async () => {
        await givenUsers({ ...hugo, settings: { theme: "dark", lang: "es" } });
        expect(await request("GET", "/users/me/settings", { token: HUGO }))
            .toEqual({ status: 200, body: { settings: { theme: "dark", lang: "es" } } });
    });

    it("returns an empty object by default", async () => {
        await givenUsers(hugo);
        expect((await request("GET", "/users/me/settings", { token: HUGO })).body).toEqual({ settings: {} });
    });

    it("answers 401 without token", async () => {
        expect((await request("GET", "/users/me/settings")).status).toBe(401);
    });

    it("answers 403 to banned users", async () => {
        await givenUsers({ ...hugo, isBanned: true });
        expect((await request("GET", "/users/me/settings", { token: HUGO })).status).toBe(403);
    });

    it("answers 404 if the account has not signed up", async () => {
        expect((await request("GET", "/users/me/settings", { token: NEWCOMER })).status).toBe(404);
    });
});

describe("PATCH /users/me/settings", () => {

    it("replaces and adds the first level keys sent, keeping the rest", async () => {
        await givenUsers({ ...hugo, settings: { theme: "dark", lang: "es", privacy: { following: true, liked: true } } });
        const res = await request("PATCH", "/users/me/settings", { token: HUGO, body: { theme: "light", privacy: { liked: false }, font: "big" } });
        const settings = { theme: "light", lang: "es", privacy: { liked: false }, font: "big" };
        expect(res).toEqual({ status: 200, body: { settings } });
        expect((await readUser("hugo"))?.settings).toEqual(settings);
    });

    it("answers 400 if the body is not an object with settings, or they take more than 4 KB", async () => {
        await givenUsers(hugo);
        for (const body of [{}, [], [1], { a: "x".repeat(4100) }]) {
            expect((await request("PATCH", "/users/me/settings", { token: HUGO, body })).status, JSON.stringify(body).slice(0, 40)).toBe(400);
        }
        expect(await readUser("hugo")).toEqual(hugo);
    });

    it("answers 401 without token", async () => {
        expect((await request("PATCH", "/users/me/settings", { body: { theme: "light" } })).status).toBe(401);
    });

    it("answers 403 to banned users, without changing them", async () => {
        const banned = { ...hugo, isBanned: true };
        await givenUsers(banned);
        expect((await request("PATCH", "/users/me/settings", { token: HUGO, body: { theme: "light" } })).status).toBe(403);
        expect(await readUser("hugo")).toEqual(banned);
    });

    it("answers 404 if the account has not signed up", async () => {
        expect((await request("PATCH", "/users/me/settings", { token: NEWCOMER, body: { theme: "light" } })).status).toBe(404);
    });
});

describe("DELETE /users/me", () => {

    it("deletes the profile and what depends on it", async () => {
        await givenUsers(hugo, marco);
        await givenArtists(hugoArtist);

        expect(await request("DELETE", "/users/me", { token: HUGO })).toEqual({ status: 204, body: null });
        expect(await readUser("hugo")).toBeNull();
        expect(await Database.transaction(t => ArtistDAO.findByUsername(t, "hugo", true))).toBeNull();
        expect(await readUser("marco")).not.toBeNull();
    });

    it("deletes its pictures, then its Supabase Auth account", async () => {
        await givenUsers(hugo);
        await request("DELETE", "/users/me", { token: HUGO });

        expect(deleteSupabaseFolder).toHaveBeenCalledExactlyOnceWith(HUGO);
        expect(deleteSupabaseUser).toHaveBeenCalledExactlyOnceWith(HUGO);
        expect(deleteSupabaseFolder).toHaveBeenCalledBefore(deleteSupabaseUser);
    });

    it("keeps the profile if the pictures cannot be deleted", async () => {
        await givenUsers(hugo);
        deleteSupabaseFolder.mockRejectedValueOnce(new Error("Supabase is down"));
        const log = vi.spyOn(console, "error").mockImplementation(() => {});

        expect(await request("DELETE", "/users/me", { token: HUGO })).toEqual({ status: 500, body: { error: "Internal error" } });
        expect(await readUser("hugo")).toEqual(hugo);
        expect(deleteSupabaseUser).not.toHaveBeenCalled();
        log.mockRestore();
    });

    it("keeps the profile if the Supabase Auth account cannot be deleted", async () => {
        await givenUsers(hugo);
        deleteSupabaseUser.mockRejectedValueOnce(new Error("Supabase is down"));
        const log = vi.spyOn(console, "error").mockImplementation(() => {});

        expect(await request("DELETE", "/users/me", { token: HUGO })).toEqual({ status: 500, body: { error: "Internal error" } });
        expect(await readUser("hugo")).toEqual(hugo);
        log.mockRestore();
    });

    it("answers 404 if the account has not signed up", async () => {
        expect((await request("DELETE", "/users/me", { token: NEWCOMER })).status).toBe(404);
        expect(deleteSupabaseUser).not.toHaveBeenCalled();
    });

    it("answers 401 without token", async () => {
        expect((await request("DELETE", "/users/me")).status).toBe(401);
        expect(deleteSupabaseUser).not.toHaveBeenCalled();
    });

    it("answers 403 to banned users, without deleting anything", async () => {
        await givenUsers({ ...hugo, isBanned: true });
        expect((await request("DELETE", "/users/me", { token: HUGO })).status).toBe(403);
        expect(await readUser("hugo")).not.toBeNull();
        expect(deleteSupabaseFolder).not.toHaveBeenCalled();
        expect(deleteSupabaseUser).not.toHaveBeenCalled();
    });
});

describe("GET /users (search)", () => {

    const usernames = (res: { body: { users: { username: string }[] } }) => res.body.users.map(u => u.username);

    it("lists every user sorted by username, with their public profiles", async () => {
        await givenUsers(oscar, marco, hugo);
        expect(await request("GET", "/users")).toEqual({
            status: 200, body: { users: [profile(hugo), profile(marco), profile(oscar)], total: 3, nextCursor: null },
        });
    });

    it("searches the username and the name, ignoring case", async () => {
        await givenUsers(oscar, marco, hugo);
        expect(usernames(await request("GET", "/users?q=MA"))).toEqual(["marco", "oscar"]);
        expect(usernames(await request("GET", "/users?q=%20hugo%20"))).toEqual(["hugo"]);
    });

    it("pages with limit and the cursor of the previous page", async () => {
        await givenUsers(oscar, marco, hugo);
        const first = await request("GET", "/users?limit=2");
        expect([usernames(first), first.body.total, first.body.nextCursor]).toEqual([["hugo", "marco"], 3, "marco"]);
        const second = await request("GET", "/users?limit=2&after=marco");
        expect([usernames(second), second.body.total, second.body.nextCursor]).toEqual([["oscar"], 3, null]);
    });

    it("clamps limit between 1 and 100", async () => {
        await givenUsers(oscar, marco, hugo);
        expect(usernames(await request("GET", "/users?limit=0"))).toEqual(["hugo"]);
        expect(usernames(await request("GET", "/users?limit=1000"))).toHaveLength(3);
    });

    it("lists banned users only to admins, with the moderation flags", async () => {
        const banned = { ...marco, isBanned: true };
        await givenUsers(admin, banned, hugo);
        expect(usernames(await request("GET", "/users"))).toEqual(["hugo", "oscar"]);
        expect(usernames(await request("GET", "/users?banned=true"))).toEqual([]);
        expect((await request("GET", "/users", { token: OSCAR })).body.users).toEqual([moderated(hugo), moderated(banned), moderated(admin)]);
        expect(usernames(await request("GET", "/users?banned=true", { token: OSCAR }))).toEqual(["marco"]);
        expect(usernames(await request("GET", "/users?banned=false", { token: OSCAR }))).toEqual(["hugo", "oscar"]);
    });

    it("lists the pending artist requests only to admins, with when they were made", async () => {
        const date = new Date("2026-10-30T08:00:00.000Z");
        const pending = { ...hugo, artistRequestDate: date, artistRequestPending: true };
        await givenUsers(admin, pending, { ...marco, artistRequestDate: date });
        expect(await request("GET", "/users?pending_request=true", { token: OSCAR })).toEqual({
            status: 200, body: { users: [{ ...moderated(pending), requestedAt: date.toISOString() }], total: 1, nextCursor: null },
        });
        expect(usernames(await request("GET", "/users?pending_request=false", { token: OSCAR }))).toEqual(["marco", "oscar"]);
        expect((await request("GET", "/users?pending_request=true", { token: MARCO })).status).toBe(403);
        expect((await request("GET", "/users?pending_request=true")).status).toBe(403);
    });

    it("answers 400 if limit, banned or pending_request are not valid, or a parameter is repeated", async () => {
        for (const query of ["limit=abc", "limit=1.5", "banned=yes", "pending_request=yes", "q=a&q=b"]) {
            expect((await request("GET", `/users?${query}`)).status, query).toBe(400);
        }
    });

    it("answers 401 with an invalid token", async () => {
        expect((await request("GET", "/users", { token: "invalid" })).status).toBe(401);
    });
});

describe("GET /users/:username/username-available", () => {

    it("says whether nobody has the username, banned users included", async () => {
        await givenUsers(hugo, { ...marco, isBanned: true });
        expect(await request("GET", "/users/newbie/username-available")).toEqual({ status: 200, body: { available: true } });
        expect((await request("GET", "/users/hugo/username-available")).body).toEqual({ available: false });
        expect((await request("GET", "/users/marco/username-available")).body).toEqual({ available: false });
    });

    it("answers 400 if the username is not valid", async () => {
        for (const username of ["ab", "Hugo", "dot.ted", "a".repeat(31)]) {
            expect((await request("GET", `/users/${username}/username-available`)).status, username).toBe(400);
        }
    });
});
