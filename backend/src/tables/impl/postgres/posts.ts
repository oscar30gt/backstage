import type { Database } from "../../../lib/database.ts";
import type { LikedPostSearch, NewPost, PostDAO, PostDetails, PostFilter, PostSearch, PostVO } from "../../posts.ts";
import { hideBanned, userNotBanned } from "../../../utils/moderation.ts";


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
 * The posts a filter matches, using the placeholders $1 to $6 (see `filterParams`).
 * Days are UTC: a post created on a day is created from its 00:00 until the next one.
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
     AND ${visible(false)}`;

/** The values of the placeholders $1 to $6 of `MATCHES` */
const filterParams = (filter: PostFilter): unknown[] =>
    [filter.artists, filter.createdFrom, filter.createdUntil, filter.maxAgeRating, filter.genres, filter.type];

/** PostgreSQL implementation of `PostDAO`. */
export class PgPostDAO implements PostDAO {

    // ---- Reads ----

    async findById(db: Database, id: number, includeBanned = false, viewer: string | null = null): Promise<PostDetails | null> {
        return db.queryOne<PostDetails>(
            `SELECT ${DETAILS} FROM posts ${joinViewerLike(2)} WHERE posts.id = $1 AND ${visible(includeBanned)}`,
            [id, viewer]
        );
    }

    async search(db: Database, search: PostSearch, viewer: string | null = null): Promise<PostDetails[]> {
        return db.query<PostDetails>(
            `SELECT ${DETAILS} FROM posts ${joinViewerLike(9)}
             WHERE ${MATCHES} AND ($7::bigint IS NULL OR posts.id < $7)
             ORDER BY posts.id DESC LIMIT $8`,
            [...filterParams(search), search.after, search.limit, viewer]
        );
    }

    async count(db: Database, filter: PostFilter): Promise<number> {
        const row = await db.queryOne<{ count: number }>(`SELECT count(*) FROM posts WHERE ${MATCHES}`, filterParams(filter));
        return row!.count;
    }

    async searchLiked(db: Database, search: LikedPostSearch, viewer: string | null = null): Promise<PostDetails[]> {
        // The page starts after the like of the post $2. If the user no longer likes it, the page is empty
        return db.query<PostDetails>(
            `SELECT ${DETAILS} FROM ${LIKED} ${joinViewerLike(4)}
             WHERE ${LIKED_BY} AND ($2::bigint IS NULL OR (liker.creation_date, liker.post) <
                    (SELECT l.creation_date, l.post FROM likes l WHERE l.username = $1 AND l.post = $2))
             ORDER BY liker.creation_date DESC, liker.post DESC LIMIT $3`,
            [search.likedBy, search.after, search.limit, viewer]
        );
    }

    async countLiked(db: Database, username: string): Promise<number> {
        const row = await db.queryOne<{ count: number }>(`SELECT count(*) FROM ${LIKED} WHERE ${LIKED_BY}`, [username]);
        return row!.count;
    }

    // ---- Writes ----

    async insert(db: Database, post: NewPost): Promise<PostVO> {
        const row = await db.queryOne<PostVO>(
            `INSERT INTO posts (title, description, banner_url, theme_color, genre, age_rating, comments_enabled, owner)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING ${COLS}`,
            [post.title, post.description, post.bannerUrl, post.themeColor, post.genre, post.ageRating, post.commentsEnabled, post.owner]
        );
        return row!;
    }

    async delete(db: Database, id: number): Promise<boolean> {
        return await db.exec(`DELETE FROM posts WHERE id = $1`, [id]) > 0;
    }
}
