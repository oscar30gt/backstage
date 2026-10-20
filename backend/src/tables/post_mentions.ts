import type { Database } from "../database.ts";
import { hideBanned, postNotBanned, userNotBanned } from "./moderation.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "post_mentions" table.
 *
 * Artists mentioned in posts (N:M between posts and artists).
 *
 * | Column    | Type | Constraints                   |
 * | --------- | ---- | ----------------------------- |
 * | post      | int8 | Primary, FK posts(id)         |
 * | mentioned | text | Primary, FK artists(username) |
 */
export interface PostMentionVO {

    /** ID of the post with the mention (PK, FK) */
    post: number;

    /** Username of the mentioned artist (PK, FK) */
    mentioned: string;
}


// ------- Data Access Object (DAO) class -----------------------------------------------


/** Columns of the "post_mentions" table */
const COLS = "post, mentioned";

/** Hides the mentions of banned artists and the mentions in posts by banned artists */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, postNotBanned("post_mentions.post"), userNotBanned("post_mentions.mentioned"));

/**
 * Data Access Object (DAO) for the "post_mentions" table.
 * Utility class: every method is static and runs on the given connection.
 * Reads hide banned users and their content, unless includeBanned is true.
 */

export interface PostMentionDAO {
    findByPost(db: Database, post: number, includeBanned?: boolean): Promise<PostMentionVO[]>;
    findByMentioned(db: Database, mentioned: string, includeBanned?: boolean): Promise<PostMentionVO[]>;
    insert(db: Database, vo: PostMentionVO): Promise<void>;
    delete(db: Database, post: number, mentioned: string): Promise<boolean>;
}

class PgPostMentionDAO implements PostMentionDAO {

    /** Lists the artists mentioned in a post, sorted by username */
    async findByPost(db: Database, post: number, includeBanned = false): Promise<PostMentionVO[]> {
        return db.query<PostMentionVO>(
            `SELECT ${COLS} FROM post_mentions WHERE post = $1 AND ${visible(includeBanned)} ORDER BY mentioned`,
            [post]
        );
    }

    /** Lists the posts that mention an artist, newest first */
    async findByMentioned(db: Database, mentioned: string, includeBanned = false): Promise<PostMentionVO[]> {
        return db.query<PostMentionVO>(
            `SELECT ${COLS} FROM post_mentions WHERE mentioned = $1 AND ${visible(includeBanned)} ORDER BY post DESC`,
            [mentioned]
        );
    }

    /** Mentions an artist in a post */
    async insert(db: Database, vo: PostMentionVO): Promise<void> {
        await db.exec(`INSERT INTO post_mentions (post, mentioned) VALUES ($1, $2)`, [vo.post, vo.mentioned]);
    }

    /**
     * Removes the mention of an artist from a post.
     * @returns whether the artist was mentioned
     */
    async delete(db: Database, post: number, mentioned: string): Promise<boolean> {
        return await db.exec(
            `DELETE FROM post_mentions WHERE post = $1 AND mentioned = $2`,
            [post, mentioned]
        ) > 0;
    }
}

export const PostMentionDAO: PostMentionDAO = new PgPostMentionDAO();
