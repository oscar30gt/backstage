import type { Database } from "../../../lib/database.ts";
import type { NewPost, PostDAO, PostDetails, PostFilter, PostSearch, PostVO } from "../../posts.ts";
import { hideBanned, userNotBanned } from "../../../utils/moderation.ts";


/** Columns of the "posts" table */
const COLS = `posts.id, posts.title, posts.description, posts.banner_pic AS "bannerPic",
              posts.theme_color AS "themeColor", posts.genre, posts.age_rating AS "ageRating",
              posts.comments_enabled AS "commentsEnabled", posts.owner, posts.creation_date AS "creationDate"`;

/** Columns of the "posts" table, plus its mentions and the number of its concerts, likes and comments */
const DETAILS = `${COLS},
    ARRAY(SELECT m.mentioned FROM post_mentions m
          WHERE m.post = posts.id AND ${userNotBanned("m.mentioned")} ORDER BY m.mentioned) AS mentions,
    (SELECT count(*) FROM concerts c WHERE c.post = posts.id) AS "concertCount",
    (SELECT count(*) FROM likes l WHERE l.liked = posts.id AND ${userNotBanned("l.liker")}) AS "likeCount",
    (SELECT count(*) FROM comments c WHERE c.post = posts.id AND c.parent IS NULL AND ${userNotBanned("c.author")}) AS "commentCount"`;

/** Hides the posts of banned artists */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, userNotBanned("posts.owner"));

/**
 * The posts a filter matches, using the placeholders $1 to $6 (see `filterParams`).
 * Days are UTC: a post created on a day is created from its 00:00 until the next one.
 */
const MATCHES =
    `($1::text[] IS NULL OR posts.owner = ANY($1)
                         OR EXISTS (SELECT 1 FROM post_mentions m
                                    WHERE m.post = posts.id AND m.mentioned = ANY($1) AND ${userNotBanned("m.mentioned")}))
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

    async findById(db: Database, id: number, includeBanned = false): Promise<PostDetails | null> {
        return db.queryOne<PostDetails>(
            `SELECT ${DETAILS} FROM posts WHERE id = $1 AND ${visible(includeBanned)}`,
            [id]
        );
    }

    async search(db: Database, search: PostSearch): Promise<PostDetails[]> {
        return db.query<PostDetails>(
            `SELECT ${DETAILS} FROM posts
             WHERE ${MATCHES} AND ($7::bigint IS NULL OR posts.id < $7)
             ORDER BY posts.id DESC LIMIT $8`,
            [...filterParams(search), search.after, search.limit]
        );
    }

    async count(db: Database, filter: PostFilter): Promise<number> {
        const row = await db.queryOne<{ count: number }>(`SELECT count(*) FROM posts WHERE ${MATCHES}`, filterParams(filter));
        return row!.count;
    }

    // ---- Writes ----

    async insert(db: Database, post: NewPost): Promise<PostVO> {
        const row = await db.queryOne<PostVO>(
            `INSERT INTO posts (title, description, banner_pic, theme_color, genre, age_rating, comments_enabled, owner)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING ${COLS}`,
            [post.title, post.description, post.bannerPic, post.themeColor, post.genre, post.ageRating, post.commentsEnabled, post.owner]
        );
        return row!;
    }

    async delete(db: Database, id: number): Promise<boolean> {
        return await db.exec(`DELETE FROM posts WHERE id = $1`, [id]) > 0;
    }
}
