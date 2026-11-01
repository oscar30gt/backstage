// The Moderation section of API_REFERENCE.md: bans and the admin role.

import { describe, expect, it, vi } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { startApi } from "./utils/api.ts";
import { HUGO, MARCO, NEWCOMER, OSCAR, admin, givenUsers, hugo, marco, readUser } from "./utils/sample-data.ts";

vi.mock("../src/lib/supabase.ts", () => import("./utils/supabase-mock.ts"));

useTestDatabase(import.meta.url);
const request = startApi();

describe.each([
    ["GET", "ban"], ["POST", "ban"], ["DELETE", "ban"], ["GET", "admin"], ["POST", "admin"], ["DELETE", "admin"],
])("%s /users/:username/%s", (method, action) => {

    const path = `/users/marco/${action}`;

    it("answers 401 without token or with an invalid one", async () => {
        await givenUsers(admin, marco);
        expect((await request(method, path)).status).toBe(401);
        expect((await request(method, path, { token: "invalid" })).status).toBe(401);
    });

    it("answers 403 to users that are not admins, banned admins and accounts without profile", async () => {
        await givenUsers(hugo, { ...admin, isBanned: true }, marco);
        expect((await request(method, path, { token: HUGO })).status).toBe(403);
        expect((await request(method, path, { token: OSCAR })).status).toBe(403);
        expect((await request(method, path, { token: NEWCOMER })).status).toBe(403);
    });

    it("answers 404 if there is no such user", async () => {
        await givenUsers(admin);
        expect(await request(method, `/users/nobody/${action}`, { token: OSCAR })).toEqual({ status: 404, body: { error: "User not found" } });
    });
});

describe("GET /users/:username/ban and /users/:username/admin", () => {

    it("says whether the user is banned, and whether it is an admin", async () => {
        await givenUsers(admin, { ...marco, isBanned: true }, hugo);
        expect(await request("GET", "/users/marco/ban", { token: OSCAR })).toEqual({ status: 200, body: { isBanned: true } });
        expect((await request("GET", "/users/hugo/ban", { token: OSCAR })).body).toEqual({ isBanned: false });
        expect(await request("GET", "/users/oscar/admin", { token: OSCAR })).toEqual({ status: 200, body: { isAdmin: true } });
        expect((await request("GET", "/users/marco/admin", { token: OSCAR })).body).toEqual({ isAdmin: false });
    });
});

describe("POST /users/:username/ban", () => {

    it("bans the user, who is hidden from everyone but admins", async () => {
        await givenUsers(admin, hugo, marco);
        expect(await request("POST", "/users/marco/ban", { token: OSCAR })).toEqual({ status: 204, body: null });

        expect((await readUser("marco"))?.isBanned).toBe(true);
        expect((await request("GET", "/users/marco", { token: HUGO })).status).toBe(404);
        expect((await request("GET", "/users/marco", { token: OSCAR })).body.user.isBanned).toBe(true);
    });

    it("leaves the banned user out of the endpoints that need authentication", async () => {
        await givenUsers(admin, marco);
        await request("POST", "/users/marco/ban", { token: OSCAR });
        expect((await request("GET", "/users/me", { token: MARCO })).status).toBe(403);
    });

    it("answers 409 if the user is already banned", async () => {
        await givenUsers(admin, { ...marco, isBanned: true });
        expect((await request("POST", "/users/marco/ban", { token: OSCAR })).status).toBe(409);
    });
});

describe("DELETE /users/:username/ban", () => {

    it("removes the ban", async () => {
        await givenUsers(admin, { ...marco, isBanned: true });
        expect(await request("DELETE", "/users/marco/ban", { token: OSCAR })).toEqual({ status: 204, body: null });
        expect(await readUser("marco")).toEqual(marco);
        expect((await request("GET", "/users/marco")).status).toBe(200);
    });

    it("answers 409 if the user is not banned", async () => {
        await givenUsers(admin, marco);
        expect((await request("DELETE", "/users/marco/ban", { token: OSCAR })).status).toBe(409);
    });
});

describe("POST /users/:username/admin", () => {

    it("gives the admin role, which lets the user moderate", async () => {
        await givenUsers(admin, hugo, marco);
        expect(await request("POST", "/users/hugo/admin", { token: OSCAR })).toEqual({ status: 204, body: null });
        expect((await readUser("hugo"))?.isAdmin).toBe(true);
        expect((await request("POST", "/users/marco/ban", { token: HUGO })).status).toBe(204);
    });

    it("answers 409 if the user is already an admin", async () => {
        await givenUsers(admin);
        expect((await request("POST", "/users/oscar/admin", { token: OSCAR })).status).toBe(409);
    });
});

describe("DELETE /users/:username/admin", () => {

    it("removes the admin role", async () => {
        await givenUsers(admin, { ...hugo, isAdmin: true });
        expect(await request("DELETE", "/users/hugo/admin", { token: OSCAR })).toEqual({ status: 204, body: null });
        expect(await readUser("hugo")).toEqual(hugo);
    });

    it("lets admins remove their own role", async () => {
        await givenUsers(admin, marco);
        expect((await request("DELETE", "/users/oscar/admin", { token: OSCAR })).status).toBe(204);
        expect((await request("POST", "/users/marco/ban", { token: OSCAR })).status).toBe(403);
    });

    it("answers 409 if the user is not an admin", async () => {
        await givenUsers(admin, marco);
        expect((await request("DELETE", "/users/marco/admin", { token: OSCAR })).status).toBe(409);
    });
});
