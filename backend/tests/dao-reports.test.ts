// Calls every ReportDAO method, as the app does (backstage_dev on sisinf_dev), and checks the result.

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { givenComment, givenHugoPost } from "./utils/sample-data.ts";
import { Database } from "../src/lib/database.ts";
import { DuplicateError } from "../src/lib/daoError.ts";
import { ReportDAO, type NewReport, type ReportSearch } from "../src/tables/reports.ts";

useTestDatabase(import.meta.url);

/** PostgreSQL error code (SQLSTATE) of a check violation */
const CHECK_VIOLATION = "23514";

const tx = <T>(work: (db: Database) => Promise<T>): Promise<T> => Database.transaction(work);

/** A report of oscar, with no target yet */
const report: NewReport = { reporter: "oscar", reportedUser: null, post: null, comment: null, concert: null, reason: "Spam" };

/** One report of each kind of target, ids 1 to 4: marco, post 1, comment 1 and date 1 */
async function givenReports(): Promise<void> {
    const post = await givenHugoPost();
    await givenComment("hugo", post);
    await tx(async db => {
        await ReportDAO.insert(db, { ...report, reportedUser: "marco" });
        await ReportDAO.insert(db, { ...report, post });
        await ReportDAO.insert(db, { ...report, comment: 1 });
        await ReportDAO.insert(db, { ...report, concert: 1 });
    });
}

/** The ids of the reports that match the search, in a page of 10 */
const search = (filter: Partial<ReportSearch>): Promise<number[]> =>
    tx(async db => (await ReportDAO.search(db, { type: null, target: null, limit: 10, after: null, ...filter })).map(r => r.id));

describe("reads", () => {

    it("lists reports newest first, limiting the page and starting it after a report", async () => {
        await givenReports();
        expect(await search({})).toEqual([4, 3, 2, 1]);
        expect(await search({ limit: 2 })).toEqual([4, 3]);
        expect(await search({ after: 3 })).toEqual([2, 1]);
    });

    it("finds the reports of a kind of target, or of one target", async () => {
        await givenReports();
        expect(await search({ type: "reportedUser" })).toEqual([1]);
        expect(await search({ type: "concert" })).toEqual([4]);
        expect(await search({ type: "reportedUser", target: "marco" })).toEqual([1]);
        expect(await search({ type: "post", target: "1" })).toEqual([2]);
        expect(await search({ type: "post", target: "2" })).toEqual([]);
    });

    it("counts the reports that match the filter, on every page", async () => {
        await givenReports();
        await tx(async db => {
            expect(await ReportDAO.count(db, { type: null, target: null })).toBe(4);
            expect(await ReportDAO.count(db, { type: "comment", target: "1" })).toBe(1);
        });
    });
});

describe("writes", () => {

    it("inserts a report, and returns it with its id and date", async () => {
        await givenHugoPost();
        expect(await tx(db => ReportDAO.insert(db, { ...report, reportedUser: "hugo" })))
            .toEqual({ ...report, reportedUser: "hugo", id: 1, creationDate: expect.any(Date) });
    });

    it("rejects a repeated report, one without target or with two, and reporting oneself", async () => {
        await givenHugoPost();
        await tx(db => ReportDAO.insert(db, { ...report, reportedUser: "hugo" }));
        await expect(tx(db => ReportDAO.insert(db, { ...report, reportedUser: "hugo", reason: "Other" }))).rejects.toThrow(DuplicateError);
        for (const target of [{}, { reportedUser: "marco", post: 1 }, { reportedUser: "oscar" }]) {
            await expect(tx(db => ReportDAO.insert(db, { ...report, ...target }))).rejects.toMatchObject({ code: CHECK_VIOLATION });
        }
    });

    it("deletes a report, saying whether it existed", async () => {
        await givenReports();
        expect(await tx(db => ReportDAO.delete(db, 1))).toBe(true);
        expect(await tx(db => ReportDAO.delete(db, 1))).toBe(false);
        expect(await search({})).toEqual([4, 3, 2]);
    });
});
