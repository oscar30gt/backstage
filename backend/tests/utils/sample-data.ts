// Rows the tests start from, and helpers to insert them through the DAOs.

import { Database } from "../../src/lib/database.ts";
import { ArtistDAO, type ArtistVO } from "../../src/tables/artists.ts";
import { BlockedDAO } from "../../src/tables/blocked.ts";
import { CommentDAO } from "../../src/tables/comments.ts";
import { ConcertDAO, type NewConcert, type VenueInfo } from "../../src/tables/concerts.ts";
import { FollowingDAO } from "../../src/tables/following.ts";
import { GenreAffinityDAO } from "../../src/tables/genre_affinity.ts";
import type { Genre } from "../../src/lib/genres.ts";
import { PostDAO, type NewPost } from "../../src/tables/posts.ts";
import { MentionDAO } from "../../src/tables/mentions.ts";
import { UserDAO, type UserVO } from "../../src/tables/users.ts";

/** Every table of ddl.sql */
export const TABLES = [
    "artists", "been", "blocked", "comments", "concerts", "following", "genre_affinity", "likes",
    "mentions", "posts", "reports", "users", "wanna_go",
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
    username, name, avatarUrl: null, authId,
    settings: {}, artistRequestDate: null, artistRequestPending: false, isAdmin: false, isBanned: false,
});

export const oscar: UserVO = user("oscar", "Óscar Grimal Torres", OSCAR);
export const hugo: UserVO = { ...user("hugo", "Hugo García Sánchez", HUGO), avatarUrl: "https://example.com/hugo.png" };
export const marco: UserVO = user("marco", "Marco Benavides Rubia", MARCO);

/** oscar, as an admin */
export const admin: UserVO = { ...oscar, isAdmin: true };

export const hugoArtist: ArtistVO = { username: "hugo", biography: "Indie rock from Zaragoza.", genres: ["Indie", "Rock"], city: "Zaragoza" };
export const marcoArtist: ArtistVO = { username: "marco", biography: null, genres: [], city: "Huesca" };

/** A venue in Zaragoza, found in the external API */
export const ebro: VenueInfo = {
    name: "Sala del Ebro", location: { latitude: 41.6488, longitude: -0.8891 }, meta: { osmId: 1, city: "Zaragoza", country: "Spain" },
};

/** A venue in Huesca, about 66 km from ebro, found in the external API */
export const alto: VenueInfo = {
    name: "Auditorio Alto", location: { latitude: 42.1401, longitude: -0.4089 }, meta: { osmId: 2, city: "Huesca", country: "Spain" },
};

/** A custom venue, typed by the artist: without location nor meta */
export const plaza: VenueInfo = { name: "Bar de la plaza", location: null, meta: null };

/** A post of hugo, with every optional field empty */
export const hugoPost: NewPost = {
    title: "Hugo en directo", description: null, bannerUrl: null, themeColor: "#000000",
    genre: null, ageRating: null, commentsEnabled: true, owner: "hugo",
};

/** A concert at ebro, with only the required fields */
export const ebroConcert: Omit<NewConcert, "post"> = {
    venue: ebro, startTime: "2027-01-15T21:00:00", endTime: null, minPrice: null, maxPrice: null, ticketsUrl: null,
};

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

/** Inserts the follows, as [follower, artist] pairs, in one transaction. The follower and the artist must exist */
export const givenFollows = (...follows: [string, string][]): Promise<void> =>
    Database.transaction(async db => {
        for (const [follower, artist] of follows) await FollowingDAO.insert(db, follower, artist);
    });

/** Inserts the blocks, as [username, blocked] pairs, in one transaction. Both users must exist */
export const givenBlocks = (...blocks: [string, string][]): Promise<void> =>
    Database.transaction(async db => {
        for (const [username, blocked] of blocks) await BlockedDAO.insert(db, username, blocked);
    });

/**
 * Inserts a post with its concerts and mentions, in one transaction. Its owner and mentioned artists must exist.
 * @returns the id of the post
 */
export const givenPost = (post: NewPost, concerts: Omit<NewConcert, "post">[] = [ebroConcert], mentions: string[] = []): Promise<number> =>
    Database.transaction(async db => {
        const { id } = await PostDAO.insert(db, post);
        await ConcertDAO.insertAll(db, concerts.map(concert => ({ ...concert, post: id })));
        if (mentions.length > 0) await MentionDAO.insertAll(db, id, mentions);
        return id;
    });

/**
 * Inserts a comment, in its own transaction. Its author and post (and parent, if any) must exist.
 * @returns the id of the comment
 */
export const givenComment = (author: string, post: number, parent: number | null = null, content = "See you there!"): Promise<number> =>
    Database.transaction(async db => (await CommentDAO.insert(db, { author, post, content, parent })).id);

/** hugo and marco as artists, oscar as a fan, and a single post of hugo at ebro (id 1, with the date 1) */
export async function givenHugoPost(): Promise<number> {
    await givenUsers(oscar, hugo, marco);
    await givenArtists(hugoArtist, marcoArtist);
    return givenPost(hugoPost);
}

/** Creates the genre map of a user, as signing up does, in its own transaction. The user must exist */
export const givenGenres = (username: string, favorites: Genre[]): Promise<void> =>
    Database.transaction(db => GenreAffinityDAO.insertInitial(db, username, favorites));

/** Reads the genre map of a user, genre -> weight, in its own transaction */
export const readWeights = async (username: string): Promise<Record<Genre, number>> =>
    Object.fromEntries((await Database.transaction(db => GenreAffinityDAO.findByUsername(db, username)))
        .map(row => [row.genre, row.weight])) as Record<Genre, number>;

/** Reads a user, banned or not, in its own transaction. Read for nobody, so without blocksViewer */
export const readUser = async (username: string): Promise<UserVO | null> => {
    const user = await Database.transaction(db => UserDAO.findByUsername(db, username, true));
    if (user === null) return null;
    const { blocksViewer: _, ...vo } = user;
    return vo;
};
