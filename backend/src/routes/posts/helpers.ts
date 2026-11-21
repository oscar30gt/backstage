// Helpers shared by the routes that show posts (under /api/posts, and the liked posts of a user).
// Not a route: it only converts, validates, finds and lists posts.

import type { Transaction } from "../../persistence/database.ts";
import { readGenres, type Genre } from "../../lib/genres.ts";
import { BAD_REQUEST_400, HttpError, NOT_FOUND_404 } from "../../middleware/errors.ts";
import type { NewConcert, VenueInfo } from "../../persistence/tables/concerts.ts";
import { PostDAO, type NewPost, type PostDetails } from "../../persistence/tables/posts.ts";
import { readLocation } from "../location.ts";
import { parseId, toPage } from "../pagination.ts";
import { isNonemptyString } from "../users/helpers.ts";


// -------- Responses --------------------------------------------------------------------


/**
 * What the API shows of a post: the same for everyone, but liked, which tells whether the user making
 * the request likes it (false if anonymous).
 */
export type PostRes = {
    id: number;
    title: string;
    description: string | null;
    bannerUrl: string | null;
    themeColor: string;
    genre: Genre | null;
    ageRating: number | null;
    commentsEnabled: boolean;
    owner: string;
    creationDate: Date;
    mentions: string[];
    dates: number[];
    likes: number;
    comments: number;
    liked: boolean;
};

/**
 * Converts a post with its mentions, concerts, number of likes and comments, and whether the viewer
 * likes it, to what the API shows of a post.
 */
export function toPostRes(post: PostDetails): PostRes {
    return {
        id: post.id, title: post.title, description: post.description, bannerUrl: post.bannerUrl, themeColor: post.themeColor,
        genre: post.genre, ageRating: post.ageRating, commentsEnabled: post.commentsEnabled, owner: post.owner,
        creationDate: post.creationDate, mentions: post.mentions,
        dates: post.concerts, likes: post.likeCount, comments: post.commentCount, liked: post.liked,
    };
}

/**
 * What the API shows of a post liked by a user, when asked for when it was liked (includeTimestamps).
 */
export type LikedPostRes = PostRes & {
    likedAt: Date;
};

/** A page of posts, as the routes that list posts respond */
export type PostPage = {

    /** The posts of the page */
    posts: PostRes[];

    /** Number of posts that match, on every page */
    total: number;

    /** Id of the last post of the page, to ask for the next one, or null if it is the last */
    nextCursor: number | null;
};

/**
 * Converts the posts read for a page to the page the routes respond.
 * @param posts the posts read: one more than `pageSize` tells that there is a next page
 * @param total number of posts that match, on every page
 */
export function toPostPage(posts: PostDetails[], pageSize: number, total: number): PostPage {
    const page = toPage(posts, pageSize, "id");
    return { posts: page.rows.map(toPostRes), total, nextCursor: page.nextCursor };
}

/**
 * One page of the posts a user likes, the latest liked first, and how many it likes on every page.
 * The posts of the artists that block the viewer are hidden. Shared by the routes of the liked posts of a user.
 * @param after id of the post after whose like the page starts, or null for the first page
 * @param viewer username of the user making the request, to tell whether it likes each post, or null if anonymous
 * @param includeTimestamps whether each post also says when the user liked it (likedAt)
 */
export async function listLikedPosts(
    t: Transaction, username: string, pageSize: number, after: number | null, viewer: string | null, includeTimestamps: boolean
): Promise<PostPage> {
    // One post more than asked tells whether there is a next page
    const posts = await PostDAO.searchLiked(t, { likedBy: username, limit: pageSize + 1, after }, viewer);
    const page = toPostPage(posts, pageSize, await PostDAO.countLiked(t, username, viewer));
    if (includeTimestamps) page.posts = page.posts.map((post, i): LikedPostRes => ({ ...post, likedAt: posts[i].likeDate }));
    return page;
}


// -------- Validation -------------------------------------------------------------------


/** Most concerts a post can have */
const MAX_DATES = 100;

/** Most artists a post can mention */
const MAX_MENTIONS = 20;

/** Longest URL accepted, as the url domain of the database */
const MAX_URL_LENGTH = 512;

/** Highest age rating */
const MAX_AGE_RATING = 99;

/** Longest venue name accepted */
const MAX_VENUE_NAME = 200;

/** Highest ticket price (the column is a smallint) */
const MAX_PRICE = 32767;

/** A hex color, e.g. #1a2b3c */
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

/** A date and time, with optional seconds and time zone (which is ignored) */
const DATE_TIME = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(:\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:\d{2})?$/;

/** Whether a day and time (YYYY-MM-DDTHH:MM...) exist in the calendar, read as UTC. e.g. not February 30 */
const exists = (day: string, time = "00:00"): boolean => {
    const date = new Date(`${day}T${time}Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day);
};

/** Whether the value is missing, null, or non-empty text up to `maxLength` characters */
const isOptionalText = (value: unknown, maxLength = Infinity): boolean =>
    value === undefined || value === null || (isNonemptyString(value) && value.length <= maxLength);

/** Whether the value is missing, null, or an integer from 0 to `max` */
const isOptionalInteger = (value: unknown, max: number): boolean =>
    value === undefined || value === null || (Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max);

/**
 * Reads a date and time in the local time of the venue, dropping its time zone if sent.
 * @returns the date and time as YYYY-MM-DDTHH:MM[:SS], and its value to compare it
 * @throws HttpError 400 if it is not one
 */
function readLocalTime(value: unknown, field: string): { text: string; time: number } {
    const match = typeof value === "string" ? value.match(DATE_TIME) : null;
    const [, day, time, seconds = ""] = match ?? [];
    if (!match || !exists(day, time + seconds)) throw new HttpError(BAD_REQUEST_400, `${field} must be a date and time (YYYY-MM-DDTHH:MM:SS)`);
    return { text: `${day}T${time}${seconds}`, time: Date.parse(`${day}T${time}${seconds}Z`) };
}

/**
 * Reads the venue of a date: its name, and its location and meta (both optional: a custom venue has neither).
 * The size of the meta is checked by the database (concerts_venue_meta).
 * @param field name of the field in the error messages, e.g. dates[0].venue
 * @throws HttpError 400 if a field is not valid
 */
function readVenue(value: unknown, field: string): VenueInfo {
    if (typeof value !== "object" || value === null || Array.isArray(value)) throw new HttpError(BAD_REQUEST_400, `${field} must be { name, location, meta }`);
    const { name, location = null, meta = null } = value as Record<string, unknown>;

    if (!isNonemptyString(name) || name.length > MAX_VENUE_NAME) throw new HttpError(BAD_REQUEST_400, `${field}.name must be non-empty text up to ${MAX_VENUE_NAME} characters`);
    if (meta !== null && (typeof meta !== "object" || Array.isArray(meta))) throw new HttpError(BAD_REQUEST_400, `${field}.meta must be a JSON object, or null`);

    return {
        name,
        location: location === null ? null : readLocation(location, `${field}.location`),
        meta: meta as Record<string, unknown> | null,
    };
}

/**
 * Reads one of the dates of a post: a concert, without its post.
 * @throws HttpError 400 if a field is not valid
 */
function readDate(value: unknown, index: number): Omit<NewConcert, "post"> {
    const field = (name: string) => `dates[${index}].${name}`;
    const date = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
    const { venue, startTime, endTime = null, minPrice = null, maxPrice = null, ticketsUrl = null } = date;

    const venueInfo = readVenue(venue, field("venue"));
    const start = readLocalTime(startTime, field("startTime"));
    const end = endTime === null ? null : readLocalTime(endTime, field("endTime"));
    if (end !== null && end.time < start.time) throw new HttpError(BAD_REQUEST_400, `${field("endTime")} must not be before startTime`);
    if (!isOptionalInteger(minPrice, MAX_PRICE)) throw new HttpError(BAD_REQUEST_400, `${field("minPrice")} must be an integer from 0 to ${MAX_PRICE}, or null`);
    if (!isOptionalInteger(maxPrice, MAX_PRICE)) throw new HttpError(BAD_REQUEST_400, `${field("maxPrice")} must be an integer from 0 to ${MAX_PRICE}, or null`);
    if (minPrice !== null && maxPrice !== null && (minPrice as number) > (maxPrice as number)) throw new HttpError(BAD_REQUEST_400, `${field("minPrice")} must not be above maxPrice`);
    if (!isOptionalText(ticketsUrl, MAX_URL_LENGTH)) throw new HttpError(BAD_REQUEST_400, `${field("ticketsUrl")} must be non-empty text up to ${MAX_URL_LENGTH} characters, or null`);

    return {
        venue: venueInfo, startTime: start.text, endTime: end?.text ?? null,
        minPrice: minPrice as number | null, maxPrice: maxPrice as number | null, ticketsUrl: ticketsUrl as string | null,
    };
}

/**
 * Reads the body of a new post: the post without its owner, the usernames it mentions and its dates.
 * @throws HttpError 400 if a field is missing or not valid
 */
export function readNewPost(body: unknown): { post: Omit<NewPost, "owner">; mentions: string[]; dates: Omit<NewConcert, "post">[] } {
    const {
        title, description = null, bannerUrl = null, themeColor, genre = null, ageRating = null,
        commentsEnabled = true, mentions = [], dates,
    } = (body ?? {}) as Record<string, unknown>;

    if (!isNonemptyString(title)) throw new HttpError(BAD_REQUEST_400, "title is required");
    if (!isOptionalText(description)) throw new HttpError(BAD_REQUEST_400, "description must be non-empty text or null");
    if (!isOptionalText(bannerUrl, MAX_URL_LENGTH)) throw new HttpError(BAD_REQUEST_400, `bannerUrl must be non-empty text up to ${MAX_URL_LENGTH} characters, or null`);
    if (typeof themeColor !== "string" || !HEX_COLOR.test(themeColor)) throw new HttpError(BAD_REQUEST_400, "themeColor must be a hex color, e.g. #1a2b3c");
    if (!isOptionalText(genre)) throw new HttpError(BAD_REQUEST_400, "genre must be non-empty text or null");
    if (!isOptionalInteger(ageRating, MAX_AGE_RATING)) throw new HttpError(BAD_REQUEST_400, `ageRating must be an integer from 0 to ${MAX_AGE_RATING}, or null`);
    if (typeof commentsEnabled !== "boolean") throw new HttpError(BAD_REQUEST_400, "commentsEnabled must be true or false");
    if (!Array.isArray(mentions) || !mentions.every(isNonemptyString) || mentions.length > MAX_MENTIONS) throw new HttpError(BAD_REQUEST_400, `mentions must be a list of up to ${MAX_MENTIONS} usernames`);
    if (!Array.isArray(dates) || dates.length === 0 || dates.length > MAX_DATES) throw new HttpError(BAD_REQUEST_400, `dates must be a list of 1 to ${MAX_DATES} concerts`);

    return {
        post: {
            title, description: description as string | null, bannerUrl: bannerUrl as string | null, themeColor,
            genre: genre === null ? null : readGenres([genre as string], "genre")[0], ageRating: ageRating as number | null, commentsEnabled,
        },
        mentions: [...new Set(mentions)],
        dates: dates.map(readDate),
    };
}


// -------- Posts of the request ---------------------------------------------------------


/**
 * The post in the path. Used by the routes under /api/posts/:id.
 * @param includeBanned whether the posts of banned artists are found too
 * @param viewer username of the user making the request, to tell whether it likes the post, or null.
 *        The posts of the artists that block it are not found
 * @throws HttpError 404 if there is no such post, or the id is not a positive integer
 */
export async function findPost(t: Transaction, id: string, includeBanned = false, viewer: string | null = null): Promise<PostDetails> {
    const postId = parseId(id);
    const post = postId === null ? null : await PostDAO.findById(t, postId, includeBanned, viewer);
    if (!post) throw new HttpError(NOT_FOUND_404, "Post not found");
    return post;
}
