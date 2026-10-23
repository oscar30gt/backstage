import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { LikeDAO, LikeVO } from "../../likes.ts";
import { hideBanned, postNotBanned, userNotBanned } from "../../../utils/moderation.ts";


/** Columns of the "likes" table */
const COLS = "liker, liked, date";

/** Hides the likes of banned users and the likes on posts by banned artists */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, userNotBanned("likes.liker"), postNotBanned("likes.liked"));

/** PostgreSQL implementation of {@link LikeDAO}. */
export class PgLikeDAO implements LikeDAO {

    async findByPost(db: Database, post: number, includeBanned = false): Promise<LikeVO[]> {
        return db.query<LikeVO>(
            `SELECT ${COLS} FROM likes WHERE liked = $1 AND ${visible(includeBanned)} ORDER BY date DESC`,
            [post]
        );
    }

    async findByLiker(db: Database, liker: string, includeBanned = false): Promise<LikeVO[]> {
        return db.query<LikeVO>(
            `SELECT ${COLS} FROM likes WHERE liker = $1 AND ${visible(includeBanned)} ORDER BY date DESC`,
            [liker]
        );
    }

    async countByPost(db: Database, post: number, includeBanned = false): Promise<number> {
        const row = await db.queryOne<{ count: number }>(
            `SELECT COUNT(*) AS count FROM likes WHERE liked = $1 AND ${visible(includeBanned)}`,
            [post]
        );
        return row!.count;
    }

    async exists(db: Database, liker: string, post: number, includeBanned = false): Promise<boolean> {
        const row = await db.queryOne<{ exists: boolean }>(
            `SELECT EXISTS (SELECT 1 FROM likes
                            WHERE liker = $1 AND liked = $2 AND ${visible(includeBanned)}) AS exists`,
            [liker, post]
        );
        return row!.exists;
    }

    async insert(db: Database, vo: Omit<LikeVO, "date"> & { date?: Date }): Promise<void> {
        const created = await db.exec(
            `INSERT INTO likes (liker, liked, date)
             VALUES ($1, $2, COALESCE($3::timestamptz, CURRENT_TIMESTAMP))
             ON CONFLICT DO NOTHING`,
            [vo.liker, vo.liked, vo.date ?? null]
        );
        if (created === 0) throw new DuplicateError(`Couldn't create like: "${vo.liker}" already likes post ${vo.liked}`);
    }

    async delete(db: Database, liker: string, post: number): Promise<boolean> {
        return await db.exec(`DELETE FROM likes WHERE liker = $1 AND liked = $2`, [liker, post]) > 0;
    }
}
