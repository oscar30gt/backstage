// Rows the tests start from, and helpers to insert them through the DAOs.

import { Database } from "../../src/lib/database.ts";
import { ArtistDAO, type ArtistVO } from "../../src/tables/artists.ts";
import { CommentDAO } from "../../src/tables/comments.ts";
import { ConcertDAO, type NewConcert } from "../../src/tables/concerts.ts";
import { FollowingDAO } from "../../src/tables/following.ts";
import { PostDAO, type NewPost } from "../../src/tables/posts.ts";
import { PostMentionDAO } from "../../src/tables/post_mentions.ts";
import { UserDAO, type UserVO } from "../../src/tables/users.ts";
import { VenueDAO, type VenueVO } from "../../src/tables/venues.ts";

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

/** A venue in Zaragoza */
export const ebro: VenueVO = { id: 1, name: "Sala del Ebro", coordinates: { latitude: 41.6488, longitude: -0.8891 } };

/** A venue in Huesca, about 66 km from ebro */
export const alto: VenueVO = { id: 2, name: "Auditorio Alto", coordinates: { latitude: 42.1401, longitude: -0.4089 } };

/** A post of hugo, with every optional field empty */
export const hugoPost: NewPost = {
    title: "Hugo en directo", description: null, bannerPic: null, themeColor: "#000000",
    genre: null, ageRating: null, commentsEnabled: true, owner: "hugo",
};

/** A concert at ebro, with only the required fields */
export const ebroConcert: Omit<NewConcert, "post"> = {
    venue: 1, startTime: "2027-01-15T21:00:00", endTime: null, minPrice: null, maxPrice: null, ticketsUrl: null,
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

/** Inserts the follows, as [follower, followed] pairs, in one transaction. The follower and the artist must exist */
export const givenFollows = (...follows: [string, string][]): Promise<void> =>
    Database.transaction(async db => {
        for (const [follower, followed] of follows) await FollowingDAO.insert(db, follower, followed);
    });

/** Inserts the venues, in one transaction */
export const givenVenues = (...venues: VenueVO[]): Promise<void> =>
    Database.transaction(async db => {
        for (const vo of venues) await VenueDAO.insert(db, vo);
    });

/**
 * Inserts a post with its concerts and mentions, in one transaction. Its owner, venues and mentioned artists must exist.
 * @returns the id of the post
 */
export const givenPost = (post: NewPost, concerts: Omit<NewConcert, "post">[] = [ebroConcert], mentions: string[] = []): Promise<number> =>
    Database.transaction(async db => {
        const { id } = await PostDAO.insert(db, post);
        await ConcertDAO.insertAll(db, concerts.map(concert => ({ ...concert, post: id })));
        if (mentions.length > 0) await PostMentionDAO.insertAll(db, id, mentions);
        return id;
    });

/**
 * Inserts a comment, in its own transaction. Its author and post (and parent, if any) must exist.
 * @returns the id of the comment
 */
export const givenComment = (author: string, post: number, parent: number | null = null, content = "See you there!"): Promise<number> =>
    Database.transaction(async db => (await CommentDAO.insert(db, { author, post, content, parent })).id);

/** hugo and marco as artists, oscar as a fan, the venue ebro and a single post of hugo there (id 1, with the date 1) */
export async function givenHugoPost(): Promise<number> {
    await givenUsers(oscar, hugo, marco);
    await givenArtists(hugoArtist, marcoArtist);
    await givenVenues(ebro);
    return givenPost(hugoPost);
}

/** Reads a user, banned or not, in its own transaction */
export const readUser = (username: string): Promise<UserVO | null> =>
    Database.transaction(db => UserDAO.findByUsername(db, username, true));
