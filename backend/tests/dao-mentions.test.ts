// Calls every MentionDAO method, as the app does (backstage_dev on sisinf_dev), and checks the result.
// The mentions of a post are read with PostDAO (see dao-posts).

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { givenArtists, givenPost, givenUsers, hugo, hugoArtist, hugoPost, marco, marcoArtist, oscar } from "./utils/sample-data.ts";
import { Database, type Transaction } from "../src/persistence/database.ts";
import { PostDAO } from "../src/persistence/tables/posts.ts";
import { MentionDAO } from "../src/persistence/tables/mentions.ts";

useTestDatabase(import.meta.url);

const tx = <T>(work: (t: Transaction) => Promise<T>): Promise<T> => Database.transaction(work);

describe("writes", () => {

    it("mentions the visible artists, skipping the rest and repeats, and returns them sorted", async () => {
        await givenUsers(oscar, hugo, { ...marco, isBanned: true }, { ...marco, username: "ana", authId: "00000000-0000-0000-0000-000000000005" });
        await givenArtists(hugoArtist, marcoArtist, { ...marcoArtist, username: "ana" });
        const post = await givenPost(hugoPost);

        const mentioned = await tx(t => MentionDAO.insertAll(t, post, ["hugo", "oscar", "marco", "ana", "nobody", "ana"]));
        expect(mentioned).toEqual(["ana", "hugo"]);
        expect((await tx(t => PostDAO.findById(t, post)))?.mentions).toEqual(["ana", "hugo"]);
        expect(await tx(t => MentionDAO.insertAll(t, post, ["ana"]))).toEqual([]);
    });
});
