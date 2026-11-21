// Calls every CommentDAO method, as the app does (backstage_dev on sisinf_dev), and checks the result.

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { givenComment, givenHugoPost, givenPost, hugoPost } from "./utils/sample-data.ts";
import { Database, type Transaction } from "../src/persistence/database.ts";
import { CommentDAO, type CommentSearch } from "../src/persistence/tables/comments.ts";
import { UserDAO } from "../src/persistence/tables/users.ts";

useTestDatabase(import.meta.url);

const tx = <T>(work: (t: Transaction) => Promise<T>): Promise<T> => Database.transaction(work);

/** The ids of the comments that match the search, in a page of 10 */
const search = (filter: Partial<CommentSearch> & { post: number }): Promise<number[]> =>
    tx(async t => (await CommentDAO.search(t, { parent: null, limit: 10, after: null, ...filter })).map(c => c.id));

describe("reads", () => {

    it("finds a comment, with every column mapped, its number of replies, whether its author is an artist and the owner of its post", async () => {
        const post = await givenHugoPost();
        const id = await givenComment("oscar", post);
        await givenComment("hugo", post, id);
        expect(await tx(t => CommentDAO.findById(t, id))).toEqual({
            id, author: "oscar", post, creationDate: expect.any(Date), content: "See you there!", parent: null, replies: 1, authorIsArtist: false, postOwner: "hugo",
        });
        expect((await tx(t => CommentDAO.findById(t, id + 1)))?.authorIsArtist).toBe(true);
        expect(await tx(t => CommentDAO.findById(t, 9))).toBeNull();
    });

    it("hides the comments of banned users, and on the posts of banned artists, unless includeBanned is true", async () => {
        const post = await givenHugoPost();
        const oscars = await givenComment("oscar", post);
        const marcos = await givenComment("marco", post, oscars);
        await tx(t => UserDAO.setBanned(t, "marco", true));
        expect(await tx(t => CommentDAO.findById(t, marcos))).toBeNull();
        expect((await tx(t => CommentDAO.findById(t, oscars)))?.replies).toBe(0);
        expect((await tx(t => CommentDAO.findById(t, marcos, true)))?.id).toBe(marcos);

        await tx(t => UserDAO.setBanned(t, "hugo", true));
        expect(await tx(t => CommentDAO.findById(t, oscars))).toBeNull();
        expect(await search({ post })).toEqual([]);
    });

    it("lists the comments of a post that reply to a comment, or to none, oldest first", async () => {
        const post = await givenHugoPost();
        const other = await givenPost(hugoPost);
        const first = await givenComment("oscar", post);
        const reply = await givenComment("hugo", post, first);
        const second = await givenComment("marco", post);
        await givenComment("oscar", other);
        expect(await search({ post })).toEqual([first, second]);
        expect(await search({ post, parent: first })).toEqual([reply]);
        expect(await search({ post, limit: 1 })).toEqual([first]);
        expect(await search({ post, after: first })).toEqual([second]);
    });

    it("counts the comments that match the filter, on every page", async () => {
        const post = await givenHugoPost();
        const first = await givenComment("oscar", post);
        await givenComment("hugo", post, first);
        await givenComment("marco", post);
        await tx(async t => {
            expect(await CommentDAO.count(t, { post, parent: null })).toBe(2);
            expect(await CommentDAO.count(t, { post, parent: first })).toBe(1);
        });
    });
});

describe("writes", () => {

    it("inserts a comment, and returns it with its id and date", async () => {
        const post = await givenHugoPost();
        const comment = await tx(t => CommentDAO.insert(t, { author: "oscar", post, content: "Hi", parent: null }));
        expect(comment).toEqual({ id: 1, author: "oscar", post, creationDate: expect.any(Date), content: "Hi", parent: null, authorIsArtist: false });
        const reply = await tx(t => CommentDAO.insert(t, { author: "hugo", post, content: "Thanks", parent: 1 }));
        expect(reply.authorIsArtist).toBe(true);
    });

    it("deletes a comment with its replies, saying whether it existed", async () => {
        const post = await givenHugoPost();
        const id = await givenComment("oscar", post);
        const reply = await givenComment("hugo", post, id);
        expect(await tx(t => CommentDAO.delete(t, id))).toBe(true);
        expect(await tx(t => CommentDAO.delete(t, id))).toBe(false);
        expect(await tx(t => CommentDAO.findById(t, reply, true))).toBeNull();
    });
});
