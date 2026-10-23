import type { Database } from "../../../lib/database.ts";
import type { PostDAO, PostVO } from "../../posts.ts";
import { hideBanned, userNotBanned } from "../../../utils/moderation.ts";


/** Columns of the "posts" table */
const COLS = `id, title, description, banner_pic AS "bannerPic", theme_color AS "themeColor", genre,
              age_rating AS "ageRating", comments_enabled AS "commentsEnabled", owner`;

/** Hides the posts of banned artists */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, userNotBanned("posts.owner"));

/** PostgreSQL implementation of {@link PostDAO}. */
export class PgPostDAO implements PostDAO {

    async findById(db: Database, id: number, includeBanned = false): Promise<PostVO | null> {
        return db.queryOne<PostVO>(`SELECT ${COLS} FROM posts WHERE id = $1 AND ${visible(includeBanned)}`, [id]);
    }

    async findAll(db: Database, includeBanned = false): Promise<PostVO[]> {
        return db.query<PostVO>(`SELECT ${COLS} FROM posts WHERE ${visible(includeBanned)} ORDER BY id DESC`);
    }

    async findByOwner(db: Database, owner: string, includeBanned = false): Promise<PostVO[]> {
        return db.query<PostVO>(
            `SELECT ${COLS} FROM posts WHERE owner = $1 AND ${visible(includeBanned)} ORDER BY id DESC`,
            [owner]
        );
    }

    async findByArtist(db: Database, artist: string, includeBanned = false): Promise<PostVO[]> {
        return db.query<PostVO>(
            `SELECT ${COLS} FROM posts
             WHERE (owner = $1 OR id IN (SELECT post FROM post_mentions WHERE mentioned = $1))
               AND ${visible(includeBanned)}
             ORDER BY id DESC`,
            [artist]
        );
    }

    async findByGenre(db: Database, genre: string, includeBanned = false): Promise<PostVO[]> {
        return db.query<PostVO>(
            `SELECT ${COLS} FROM posts WHERE genre = $1 AND ${visible(includeBanned)} ORDER BY id DESC`,
            [genre]
        );
    }

    async findSingle(db: Database, includeBanned = false): Promise<PostVO[]> {
        return db.query<PostVO>(
            `SELECT ${COLS} FROM posts
             WHERE id IN (SELECT post FROM concerts GROUP BY post HAVING COUNT(*) = 1)
               AND ${visible(includeBanned)}
             ORDER BY id DESC`
        );
    }

    async findTours(db: Database, includeBanned = false): Promise<PostVO[]> {
        return db.query<PostVO>(
            `SELECT ${COLS} FROM posts
             WHERE id IN (SELECT post FROM concerts GROUP BY post HAVING COUNT(*) > 1)
               AND ${visible(includeBanned)}
             ORDER BY id DESC`
        );
    }

    async insert(db: Database, vo: Omit<PostVO, "id">): Promise<number> {
        const row = await db.queryOne<{ id: number }>(
            `INSERT INTO posts (title, description, banner_pic, theme_color, genre, age_rating, comments_enabled, owner)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
            [vo.title, vo.description, vo.bannerPic, vo.themeColor, vo.genre, vo.ageRating, vo.commentsEnabled, vo.owner]
        );
        return row!.id;
    }

    async update(db: Database, vo: PostVO): Promise<boolean> {
        const count = await db.exec(
            `UPDATE posts SET title = $2, description = $3, banner_pic = $4, theme_color = $5, genre = $6,
                              age_rating = $7, comments_enabled = $8, owner = $9
             WHERE id = $1`,
            [vo.id, vo.title, vo.description, vo.bannerPic, vo.themeColor, vo.genre, vo.ageRating,
             vo.commentsEnabled, vo.owner]
        );
        return count > 0;
    }

    async delete(db: Database, id: number): Promise<boolean> {
        return await db.exec(`DELETE FROM posts WHERE id = $1`, [id]) > 0;
    }
}
