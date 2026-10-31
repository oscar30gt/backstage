// Calls every ArtistDAO method, as the app does (backstage_dev on sisinf_dev), and checks the result.

import { describe, expect, it } from "vitest";
import { useTestDatabase } from "./utils/test-database.ts";
import { HUGO, givenArtists, givenUsers, hugo, hugoArtist, marco, marcoArtist, oscar } from "./utils/sample-data.ts";
import { Database } from "../src/lib/database.ts";
import { DuplicateError } from "../src/lib/daoError.ts";
import { ArtistDAO } from "../src/tables/artists.ts";
import { UserDAO } from "../src/tables/users.ts";

useTestDatabase(import.meta.url);

/** PostgreSQL error code (SQLSTATE) of a foreign key violation */
const FOREIGN_KEY_VIOLATION = "23503";

const tx = <T>(work: (db: Database) => Promise<T>): Promise<T> => Database.transaction(work);

describe("reads", () => {

    it("finds an artist, with every column mapped", async () => {
        await givenUsers(oscar, hugo, marco);
        await givenArtists(hugoArtist, marcoArtist);

        expect(await tx(db => ArtistDAO.findByUsername(db, "hugo"))).toEqual(hugoArtist);
        expect(await tx(db => ArtistDAO.findByUsername(db, "marco"))).toEqual(marcoArtist);
    });

    it("returns null for a user that is not an artist, or does not exist", async () => {
        await givenUsers(oscar);
        expect(await tx(db => ArtistDAO.findByUsername(db, "oscar"))).toBeNull();
        expect(await tx(db => ArtistDAO.findByUsername(db, "nobody"))).toBeNull();
    });

    it("lists every artist sorted by username", async () => {
        await givenUsers(hugo, marco);
        await givenArtists(marcoArtist, hugoArtist);
        expect(await tx(db => ArtistDAO.findAll(db))).toEqual([hugoArtist, marcoArtist]);
    });

    it("hides banned artists unless includeBanned is true", async () => {
        await givenUsers({ ...hugo, banned: true }, marco);
        await givenArtists(hugoArtist, marcoArtist);
        await tx(async db => {
            expect(await ArtistDAO.findByUsername(db, "hugo")).toBeNull();
            expect(await ArtistDAO.findAll(db)).toEqual([marcoArtist]);

            expect(await ArtistDAO.findByUsername(db, "hugo", true)).toEqual(hugoArtist);
            expect(await ArtistDAO.findAll(db, true)).toEqual([hugoArtist, marcoArtist]);
        });
    });
});

describe("writes", () => {

    it("inserts an artist profile for an existing user", async () => {
        await givenUsers(oscar);
        const artist = { username: "oscar", biography: null, genres: ["jazz"], city: null };
        await tx(db => ArtistDAO.insert(db, artist));
        expect(await tx(db => ArtistDAO.findByUsername(db, "oscar"))).toEqual(artist);
    });

    it("rejects a second artist profile, saying which user", async () => {
        await givenUsers(hugo);
        await givenArtists(hugoArtist);
        await expect(tx(db => ArtistDAO.insert(db, hugoArtist))).rejects.toThrow(DuplicateError);
        await expect(tx(db => ArtistDAO.insert(db, hugoArtist))).rejects.toThrow(`Couldn't create artist "hugo"`);
    });

    it("rejects the artist profile of a user that does not exist", async () => {
        await expect(tx(db => ArtistDAO.insert(db, hugoArtist))).rejects.toMatchObject({ code: FOREIGN_KEY_VIOLATION });
    });

    it("loses the artist profile when its user is deleted", async () => {
        await givenUsers(hugo);
        await givenArtists(hugoArtist);
        await tx(db => UserDAO.deleteByAuthId(db, HUGO));
        expect(await tx(db => ArtistDAO.findByUsername(db, "hugo", true))).toBeNull();
    });
});
