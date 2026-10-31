// Calls every PostMentionDAO method, as the app does (backstage_dev on sisinf_dev), and checks the result.
// The mentions of a post are read with PostDAO (see dao-posts).

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { ebro, givenArtists, givenPost, givenUsers, givenVenues, hugo, hugoArtist, hugoPost, marco, marcoArtist, oscar } from "./utils/sample-data.ts";
import { Database } from "../src/lib/database.ts";
import { PostDAO } from "../src/tables/posts.ts";
import { PostMentionDAO } from "../src/tables/post_mentions.ts";

useTestDatabase(import.meta.url);

const tx = <T>(work: (db: Database) => Promise<T>): Promise<T> => Database.transaction(work);

describe("writes", () => {

    it("mentions the visible artists, skipping the rest and repeats, and returns them sorted", async () => {
        await givenUsers(oscar, hugo, { ...marco, banned: true }, { ...marco, username: "ana", authId: "00000000-0000-0000-0000-000000000005" });
        await givenArtists(hugoArtist, marcoArtist, { ...marcoArtist, username: "ana" });
        await givenVenues(ebro);
        const post = await givenPost(hugoPost);

        const mentioned = await tx(db => PostMentionDAO.insertAll(db, post, ["hugo", "oscar", "marco", "ana", "nobody", "ana"]));
        expect(mentioned).toEqual(["ana", "hugo"]);
        expect((await tx(db => PostDAO.findById(db, post)))?.mentions).toEqual(["ana", "hugo"]);
        expect(await tx(db => PostMentionDAO.insertAll(db, post, ["ana"]))).toEqual([]);
    });
});
