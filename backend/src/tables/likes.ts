import type { Database } from "../database.ts";
import { hideBanned, postNotBanned, userNotBanned } from "./moderation.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "likes" table.
 *
 * Users liking posts (N:M). A user can like a post only once.
 *
 * | Column | Type        | Constraints                 |
 * | ------ | ----------- | --------------------------- |
 * | liker  | text        | Primary, FK users(username) |
 * | liked  | int8        | Primary, FK posts(id)       |
 * | date   | timestamptz | Default CURRENT_TIMESTAMP   |
 */
export interface LikeVO {

    /** Username of the user who likes the post (PK, FK) */
    liker: string;

    /** ID of the liked post (PK, FK) */
    liked: number;

    /** When the post was liked */
    date: Date;
}


// ------- Data Access Object (DAO) class -----------------------------------------------


/** Columns of the "likes" table */
const COLS = "liker, liked, date";

/** Hides the likes of banned users and the likes on posts by banned artists */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, userNotBanned("likes.liker"), postNotBanned("likes.liked"));

/**
 * Data Access Object (DAO) for the "likes" table.
 * Utility class: every method is static and runs on the given connection.
 * Reads hide banned users and their content, unless includeBanned is true.
 */

export interface LikeDAO {
    findByPost(db: Database, post: number, includeBanned?: boolean): Promise<LikeVO[]>;
    findByLiker(db: Database, liker: string, includeBanned?: boolean): Promise<LikeVO[]>;
    countByPost(db: Database, post: number, includeBanned?: boolean): Promise<number>;
    exists(db: Database, liker: string, post: number, includeBanned?: boolean): Promise<boolean>;
    insert(db: Database, vo: Omit<LikeVO, "date"> & { date?: Date }): Promise<void>;
    delete(db: Database, liker: string, post: number): Promise<boolean>;
}

class PgLikeDAO implements LikeDAO {

    /** Lists the likes of a post, most recent first */
    async findByPost(db: Database, post: number, includeBanned = false): Promise<LikeVO[]> {
        return db.query<LikeVO>(
            `SELECT ${COLS} FROM likes WHERE liked = $1 AND ${visible(includeBanned)} ORDER BY date DESC`,
            [post]
        );
    }

    /** Lists the likes of a user, most recent first */
    async findByLiker(db: Database, liker: string, includeBanned = false): Promise<LikeVO[]> {
        return db.query<LikeVO>(
            `SELECT ${COLS} FROM likes WHERE liker = $1 AND ${visible(includeBanned)} ORDER BY date DESC`,
            [liker]
        );
    }

    /** Counts the likes of a post */
    async countByPost(db: Database, post: number, includeBanned = false): Promise<number> {
        const row = await db.queryOne<{ count: number }>(
            `SELECT COUNT(*) AS count FROM likes WHERE liked = $1 AND ${visible(includeBanned)}`,
            [post]
        );
        return row!.count;
    }

    /** Checks whether a user likes a post */
    async exists(db: Database, liker: string, post: number, includeBanned = false): Promise<boolean> {
        const row = await db.queryOne<{ exists: boolean }>(
            `SELECT EXISTS (SELECT 1 FROM likes
                            WHERE liker = $1 AND liked = $2 AND ${visible(includeBanned)}) AS exists`,
            [liker, post]
        );
        return row!.exists;
    }

    /** Makes a user like a post. date defaults to the current time. */
    async insert(db: Database, vo: Omit<LikeVO, "date"> & { date?: Date }): Promise<void> {
        await db.exec(
            `INSERT INTO likes (liker, liked, date)
             VALUES ($1, $2, COALESCE($3::timestamptz, CURRENT_TIMESTAMP))`,
            [vo.liker, vo.liked, vo.date ?? null]
        );
    }

    /**
     * Removes the like of a user on a post.
     * @returns whether the user liked the post
     */
    async delete(db: Database, liker: string, post: number): Promise<boolean> {
        return await db.exec(`DELETE FROM likes WHERE liker = $1 AND liked = $2`, [liker, post]) > 0;
    }
}

export const LikeDAO: LikeDAO = new PgLikeDAO();
