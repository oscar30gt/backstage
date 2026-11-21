// The Reports section of API_REFERENCE.md: reporting users, posts, comments and dates, and reviewing the reports.

import { describe, expect, it, vi } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { startApi } from "./utils/api.ts";
import { MARCO, NEWCOMER, OSCAR, admin, givenComment, givenHugoPost, givenUsers } from "./utils/sample-data.ts";
import { Database } from "../src/persistence/database.ts";
import { UserDAO } from "../src/persistence/tables/users.ts";

vi.mock("../src/lib/supabase.ts", () => import("./utils/supabase-mock.ts"));

useTestDatabase(import.meta.url);
const request = startApi();

/** The token of boss, an admin */
const BOSS = "00000000-0000-0000-0000-000000000009";

const ban = (username: string) => Database.transaction(t => UserDAO.setBanned(t, username, true));

/** hugo's post (1) with a comment of hugo (1), its date (1), and boss as an admin */
async function givenWorld(): Promise<void> {
    const post = await givenHugoPost();
    await givenComment("hugo", post);
    await givenUsers({ ...admin, username: "boss", authId: BOSS });
}

/** What the API should answer about a report of oscar */
const reportRes = (id: number, target: Record<string, string | number>) => ({
    id, reporter: "oscar", reason: "Spam", creationDate: expect.any(String), target,
});

describe("POST /users/:username/report, /posts/:id/report, /comments/:id/report and /dates/:id/report", () => {

    it("reports each kind of target, and returns the report", async () => {
        await givenWorld();
        const body = { reason: "Spam" };
        expect(await request("POST", "/users/hugo/report", { token: OSCAR, body })).toEqual({ status: 201, body: { report: reportRes(1, { user: "hugo" }) } });
        expect(await request("POST", "/posts/1/report", { token: OSCAR, body })).toEqual({ status: 201, body: { report: reportRes(2, { post: 1 }) } });
        expect(await request("POST", "/comments/1/report", { token: OSCAR, body })).toEqual({ status: 201, body: { report: reportRes(3, { comment: 1 }) } });
        expect(await request("POST", "/dates/1/report", { token: OSCAR, body })).toEqual({ status: 201, body: { report: reportRes(4, { date: 1 }) } });
    });

    it("answers 400 without a valid reason, or to report oneself", async () => {
        await givenWorld();
        for (const body of [{}, { reason: " " }, { reason: "x".repeat(1001) }]) {
            expect((await request("POST", "/posts/1/report", { token: OSCAR, body })).status, JSON.stringify(body).slice(0, 40)).toBe(400);
        }
        expect(await request("POST", "/users/oscar/report", { token: OSCAR, body: { reason: "Me" } }))
            .toEqual({ status: 400, body: { error: "You cannot report yourself" } });
    });

    it("answers 409 to report the same thing twice", async () => {
        await givenWorld();
        await request("POST", "/posts/1/report", { token: OSCAR, body: { reason: "Spam" } });
        expect((await request("POST", "/posts/1/report", { token: OSCAR, body: { reason: "Other" } })).status).toBe(409);
        expect((await request("POST", "/posts/1/report", { token: MARCO, body: { reason: "Spam" } })).status).toBe(201);
    });

    it("answers 401 without token, 403 to banned users and 404 if the user has not signed up or the target is not found", async () => {
        await givenWorld();
        const body = { reason: "Spam" };
        expect((await request("POST", "/posts/1/report", { body })).status).toBe(401);
        expect((await request("POST", "/posts/1/report", { token: NEWCOMER, body })).status).toBe(404);
        for (const path of ["/users/nobody/report", "/posts/9/report", "/comments/9/report", "/dates/9/report"]) {
            expect((await request("POST", path, { token: OSCAR, body })).status, path).toBe(404);
        }
        await ban("marco");
        expect((await request("POST", "/users/marco/report", { token: OSCAR, body })).status).toBe(404);
        expect((await request("POST", "/posts/1/report", { token: MARCO, body })).status).toBe(403);
    });
});

describe("GET /reports", () => {

    /** One report of oscar on each kind of target: hugo (1), post 1 (2), comment 1 (3) and date 1 (4) */
    async function givenReports(): Promise<void> {
        await givenWorld();
        for (const path of ["/users/hugo", "/posts/1", "/comments/1", "/dates/1"]) {
            await request("POST", `${path}/report`, { token: OSCAR, body: { reason: "Spam" } });
        }
    }

    const ids = (res: { body: { reports: { id: number }[] } }) => res.body.reports.map(r => r.id);

    it("lists the reports newest first, one page at a time, with the total", async () => {
        await givenReports();
        const all = await request("GET", "/reports", { token: BOSS });
        expect(all.status).toBe(200);
        expect(all.body.reports[0]).toEqual(reportRes(4, { date: 1 }));
        expect([ids(all), all.body.total, all.body.nextCursor]).toEqual([[4, 3, 2, 1], 4, null]);
        const page = await request("GET", "/reports?limit=2&after=4", { token: BOSS });
        expect([ids(page), page.body.nextCursor]).toEqual([[3, 2], 2]);
    });

    it("filters by kind of target, and by target", async () => {
        await givenReports();
        expect(ids(await request("GET", "/reports?type=user", { token: BOSS }))).toEqual([1]);
        expect(ids(await request("GET", "/reports?type=user&target_id=hugo", { token: BOSS }))).toEqual([1]);
        expect(ids(await request("GET", "/reports?type=date&target_id=1", { token: BOSS }))).toEqual([4]);
        expect(ids(await request("GET", "/reports?type=post&target_id=9", { token: BOSS }))).toEqual([]);
    });

    it("answers 400 if a parameter is not valid, or target_id is sent without type", async () => {
        await givenWorld();
        for (const query of ["limit=abc", "after=abc", "type=venue", "target_id=1", "type=post&target_id=abc", "type=user&type=post"]) {
            expect((await request("GET", `/reports?${query}`, { token: BOSS })).status, query).toBe(400);
        }
    });

    it("answers 401 without token, and 403 to non-admins", async () => {
        await givenWorld();
        expect((await request("GET", "/reports")).status).toBe(401);
        expect((await request("GET", "/reports", { token: OSCAR })).status).toBe(403);
    });
});

describe("DELETE /reports/:id", () => {

    it("deletes the report, and answers 404 if there is none", async () => {
        await givenWorld();
        await request("POST", "/posts/1/report", { token: OSCAR, body: { reason: "Spam" } });
        expect(await request("DELETE", "/reports/1", { token: BOSS })).toEqual({ status: 204, body: null });
        expect(await request("DELETE", "/reports/1", { token: BOSS })).toEqual({ status: 404, body: { error: "Report not found" } });
        expect((await request("GET", "/reports", { token: BOSS })).body.total).toBe(0);
    });

    it("answers 401 without token, and 403 to non-admins", async () => {
        await givenWorld();
        expect((await request("DELETE", "/reports/1")).status).toBe(401);
        expect((await request("DELETE", "/reports/1", { token: OSCAR })).status).toBe(403);
    });
});
