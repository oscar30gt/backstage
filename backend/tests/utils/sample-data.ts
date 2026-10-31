// Rows the tests start from, and helpers to insert them through the DAOs.

import { Database } from "../../src/lib/database.ts";
import { ArtistDAO, type ArtistVO } from "../../src/tables/artists.ts";
import { FollowingDAO } from "../../src/tables/following.ts";
import { UserDAO, type UserVO } from "../../src/tables/users.ts";

/** Every table of ddl.sql */
export const TABLES = [
    "artists", "been", "comments", "concerts", "following", "likes",
    "post_mentions", "posts", "reports", "users", "venues", "wanna_go",
];

// Supabase Auth ids of the users. With the Supabase mock, they are also their tokens

/** oscar: a fan, and the admin when a test needs one */
export const OSCAR = "00000000-0000-0000-0000-000000000001";

/** hugo: an artist */
export const HUGO = "00000000-0000-0000-0000-000000000002";

/** marco: an artist */
export const MARCO = "00000000-0000-0000-0000-000000000003";

/** A Supabase Auth account that has not signed up yet */
export const NEWCOMER = "00000000-0000-0000-0000-000000000004";

/** A user with every column at its default value */
const user = (username: string, name: string, authId: string): UserVO => ({
    username, name, profilePic: null, authId,
    settings: {}, artistRequestDate: null, artistRequestStatus: false, isAdmin: false, banned: false,
});

export const oscar: UserVO = user("oscar", "Óscar Grimal Torres", OSCAR);
export const hugo: UserVO = { ...user("hugo", "Hugo García Sánchez", HUGO), profilePic: "https://example.com/hugo.png" };
export const marco: UserVO = user("marco", "Marco Benavides Rubia", MARCO);

/** oscar, as an admin */
export const admin: UserVO = { ...oscar, isAdmin: true };

export const hugoArtist: ArtistVO = { username: "hugo", biography: "Indie rock from Zaragoza.", genres: ["indie", "rock"], city: "Zaragoza" };
export const marcoArtist: ArtistVO = { username: "marco", biography: null, genres: [], city: "Huesca" };

/** Inserts the users, in one transaction */
export const givenUsers = (...users: UserVO[]): Promise<void> =>
    Database.transaction(async db => {
        for (const vo of users) await UserDAO.insert(db, vo);
    });

/** Inserts the artist profiles, in one transaction. Their users must exist */
export const givenArtists = (...artists: ArtistVO[]): Promise<void> =>
    Database.transaction(async db => {
        for (const vo of artists) await ArtistDAO.insert(db, vo);
    });

/** Inserts the follows, as [follower, followed] pairs, in one transaction. The follower and the artist must exist */
export const givenFollows = (...follows: [string, string][]): Promise<void> =>
    Database.transaction(async db => {
        for (const [follower, followed] of follows) await FollowingDAO.insert(db, follower, followed);
    });

/** Reads a user, banned or not, in its own transaction */
export const readUser = (username: string): Promise<UserVO | null> =>
    Database.transaction(db => UserDAO.findByUsername(db, username, true));
