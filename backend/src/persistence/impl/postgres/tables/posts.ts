import type { PgTransaction } from "../database.ts";
import { FEED_BASE_SCORE, FEED_FOLLOW_BONUS, type FeedSearch, type LikedPostDetails, type LikedPostSearch, type NewPost, type PostDAO, type PostDetails, type PostFilter, type PostSearch, type PostVO } from "../../../tables/posts.ts";
import { hideBanned, notBlockedBy, notBlockedEither, userNotBanned } from "../utils/moderation.ts";
import { point } from "../utils/sql.ts";


/** Columns of the "posts" table */
const COLS = `posts.id, posts.title, posts.description, posts.banner_url AS "bannerUrl",
              posts.theme_color AS "themeColor", posts.genre, posts.age_rating AS "ageRating",
              posts.comments_enabled AS "commentsEnabled", posts.owner, posts.creation_date AS "creationDate"`;

/**
 * Columns of the "posts" table, plus its mentions, the ids of its concerts and the number of its likes and comments.
 * The ids are read as JSON, which pg parses to numbers (a bigint[] would be parsed to strings).
 */
const DETAILS = `${COLS},
    ARRAY(SELECT m.artist FROM mentions m
          WHERE m.post = posts.id AND ${userNotBanned("m.artist")} ORDER BY m.artist) AS mentions,
    to_json(ARRAY(SELECT c.id FROM concerts c WHERE c.post = posts.id ORDER BY c.start_time, c.id)) AS concerts,
    (SELECT count(*) FROM likes l WHERE l.post = posts.id AND ${userNotBanned("l.username")}) AS "likeCount",
    (SELECT count(*) FROM comments c WHERE c.post = posts.id AND c.parent IS NULL AND ${userNotBanned("c.author")}) AS "commentCount",
    viewer_like.username IS NOT NULL AS liked`;

/**
 * Joins the posts with the like of the viewer whose username is the placeholder `viewer` (e.g. 2 for $2),
 * if any. Read with `DETAILS`, which tells from it whether the viewer likes each post. A null viewer
 * matches no like: likes always have a username.
 */
const joinViewerLike = (viewer: number): string =>
    `LEFT JOIN likes viewer_like ON viewer_like.post = posts.id AND viewer_like.username = $${viewer}`;

/** Hides the posts of banned artists */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, userNotBanned("posts.owner"));

/** The liked posts, each with its like (liker). Filtered with `LIKED_BY` */
const LIKED = `likes liker JOIN posts ON posts.id = liker.post`;

/** The posts of `LIKED` that the user whose username is $1 likes, hiding those of banned artists */
const LIKED_BY = `liker.username = $1 AND ${visible(false)}`;

/**
 * The posts a filter matches, using the placeholders $1 to $13 (see `filterParams`).
 * Days of creation are UTC: a post created on a day is created from its 00:00 until the next one.
 * The filters of the concerts ($7 to $13) are met by the same concert, which is only looked for when one is set.
 * Its days are those of the venue, concerts at venues without location are never near a point, and those without prices
 * never match a price: a concert costs from its cheapest ticket to its most expensive one.
 */
const MATCHES =
    `($1::text[] IS NULL OR posts.owner = ANY($1)
                         OR EXISTS (SELECT 1 FROM mentions m
                                    WHERE m.post = posts.id AND m.artist = ANY($1) AND ${userNotBanned("m.artist")}))
     AND ($2::date IS NULL OR posts.creation_date >= $2::date::timestamp AT TIME ZONE 'UTC')
     AND ($3::date IS NULL OR posts.creation_date < ($3::date + 1)::timestamp AT TIME ZONE 'UTC')
     AND ($4::int IS NULL OR posts.age_rating IS NULL OR posts.age_rating <= $4)
     AND ($5::text[] IS NULL OR posts.genre = ANY($5))
     AND ($6::text IS NULL OR ($6 = 'tour') = ((SELECT count(*) FROM concerts c WHERE c.post = posts.id) > 1))
     AND (($9::float8 IS NULL AND $10::date IS NULL AND $11::date IS NULL AND $12::int IS NULL AND $13::int IS NULL)
          OR EXISTS (SELECT 1 FROM concerts c
                     WHERE c.post = posts.id
                       AND ($9::float8 IS NULL OR ST_DWithin(c.venue_location, ${point("$7", "$8")}, $9))
                       AND ($10::date IS NULL OR c.start_time >= $10::date)
                       AND ($11::date IS NULL OR c.start_time < $11::date + 1)
                       AND ($12::int IS NULL OR COALESCE(c.max_price, c.min_price) >= $12)
                       AND ($13::int IS NULL OR COALESCE(c.min_price, c.max_price) <= $13)))
     AND ${visible(false)}`;

/** The values of the placeholders $1 to $13 of `MATCHES` */
const filterParams = (filter: PostFilter): unknown[] => [
    filter.artists, filter.createdFrom, filter.createdUntil, filter.maxAgeRating, filter.genres, filter.type,
    filter.near?.center.latitude ?? null, filter.near?.center.longitude ?? null, filter.near?.maxDistance ?? null,
    filter.startsFrom ?? null, filter.startsUntil ?? null, filter.minPrice ?? null, filter.maxPrice ?? null,
];

/** PostgreSQL implementation of `PostDAO`. */
export class PgPostDAO implements PostDAO {

    // ---- Reads ----

    async findById(t: PgTransaction, id: number, includeBanned = false, viewer: string | null = null): Promise<PostDetails | null> {
        return t.queryOne<PostDetails>(
            `SELECT ${DETAILS} FROM posts ${joinViewerLike(2)}
             WHERE posts.id = $1 AND ${visible(includeBanned)} AND ${notBlockedBy("posts.owner", 2)}`,
            [id, viewer]
        );
    }

    async findAllById(t: PgTransaction, ids: number[], viewer: string | null = null): Promise<PostDetails[]> {
        if (ids.length === 0) return [];
        return t.query<PostDetails>(
            `SELECT ${DETAILS} FROM posts ${joinViewerLike(2)}
             WHERE posts.id = ANY($1::bigint[]) AND ${visible(false)} AND ${notBlockedBy("posts.owner", 2)}`,
            [ids, viewer]
        );
    }

    async search(t: PgTransaction, search: PostSearch, viewer: string | null = null): Promise<PostDetails[]> {
        return t.query<PostDetails>(
            `SELECT ${DETAILS} FROM posts ${joinViewerLike(16)}
             WHERE ${MATCHES} AND ${notBlockedBy("posts.owner", 16)} AND ($14::bigint IS NULL OR posts.id < $14)
             ORDER BY posts.id DESC LIMIT $15`,
            [...filterParams(search), search.after, search.limit, viewer]
        );
    }

    async count(t: PgTransaction, filter: PostFilter, viewer: string | null = null): Promise<number> {
        const row = await t.queryOne<{ count: number }>(
            `SELECT count(*) FROM posts WHERE ${MATCHES} AND ${notBlockedBy("posts.owner", 14)}`,
            [...filterParams(filter), viewer]
        );
        return row!.count;
    }

    async searchLiked(t: PgTransaction, search: LikedPostSearch, viewer: string | null = null): Promise<LikedPostDetails[]> {
        // The page starts after the like of the post $2. If the user no longer likes it, the page is empty
        return t.query<LikedPostDetails>(
            `SELECT ${DETAILS}, liker.creation_date AS "likeDate" FROM ${LIKED} ${joinViewerLike(4)}
             WHERE ${LIKED_BY} AND ${notBlockedBy("posts.owner", 4)} AND ($2::bigint IS NULL OR (liker.creation_date, liker.post) <
                    (SELECT l.creation_date, l.post FROM likes l WHERE l.username = $1 AND l.post = $2))
             ORDER BY liker.creation_date DESC, liker.post DESC LIMIT $3`,
            [search.likedBy, search.after, search.limit, viewer]
        );
    }

    async countLiked(t: PgTransaction, username: string, viewer: string | null = null): Promise<number> {
        const row = await t.queryOne<{ count: number }>(
            `SELECT count(*) FROM ${LIKED} WHERE ${LIKED_BY} AND ${notBlockedBy("posts.owner", 2)}`,
            [username, viewer]
        );
        return row!.count;
    }

    async feed(t: PgTransaction, search: FeedSearch, viewer: string | null): Promise<PostDetails[]> {
        // Upcoming as in the search of dates: starting today or later, in the local time of the venue
        return t.query<PostDetails>(
            `SELECT ${DETAILS}
             FROM posts ${joinViewerLike(1)}
             LEFT JOIN genre_affinity ga ON ga.username = $1 AND ga.genre = posts.genre
             WHERE ${visible(false)}
               AND ${notBlockedEither("posts.owner", 1)}
               AND posts.owner IS DISTINCT FROM $1
               AND posts.id <> ALL ($2::bigint[])
               AND EXISTS (SELECT 1 FROM concerts c WHERE c.post = posts.id AND c.start_time >= CURRENT_DATE)
             -- Weighted random order (Efraimidis–Spirakis): the chance of each post coming first is proportional to its score
             ORDER BY ln(1 - random()) / (
                   $4::real
                 + COALESCE(ga.weight, 0)
                 + $5::real * (SELECT count(*) FROM following f
                               WHERE f.follower = $1
                                 AND ${userNotBanned("f.artist")}
                                 AND (f.artist = posts.owner
                                      OR EXISTS (SELECT 1 FROM mentions m WHERE m.post = posts.id AND m.artist = f.artist)))
               ) DESC
             LIMIT $3`,
            [viewer, search.seen, search.limit, FEED_BASE_SCORE, FEED_FOLLOW_BONUS]
        );
    }

    // ---- Writes ----

    async insert(t: PgTransaction, post: NewPost): Promise<PostVO> {
        const row = await t.queryOne<PostVO>(
            `INSERT INTO posts (title, description, banner_url, theme_color, genre, age_rating, comments_enabled, owner)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING ${COLS}`,
            [post.title, post.description, post.bannerUrl, post.themeColor, post.genre, post.ageRating, post.commentsEnabled, post.owner]
        );
        return row!;
    }

    async delete(t: PgTransaction, id: number): Promise<boolean> {
        return await t.exec(`DELETE FROM posts WHERE id = $1`, [id]) > 0;
    }
}
