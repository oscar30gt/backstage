import type { Database } from "../../../lib/database.ts";
import type { CommentDAO, CommentVO } from "../../comments.ts";
import { hideBanned, postNotBanned, userNotBanned } from "../../../utils/moderation.ts";


/** Columns of the "comments" table */
const COLS = "id, author, post, date, content, parent";

/** Hides the comments of banned users and the comments on posts by banned artists */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, userNotBanned("comments.author"), postNotBanned("comments.post"));

/** PostgreSQL implementation of {@link CommentDAO}. */
export class PgCommentDAO implements CommentDAO {

    async findById(db: Database, id: number, includeBanned = false): Promise<CommentVO | null> {
        return db.queryOne<CommentVO>(
            `SELECT ${COLS} FROM comments WHERE id = $1 AND ${visible(includeBanned)}`,
            [id]
        );
    }

    async findByPost(db: Database, post: number, includeBanned = false): Promise<CommentVO[]> {
        return db.query<CommentVO>(
            `SELECT ${COLS} FROM comments WHERE post = $1 AND ${visible(includeBanned)} ORDER BY date`,
            [post]
        );
    }

    async findReplies(db: Database, parent: number, includeBanned = false): Promise<CommentVO[]> {
        return db.query<CommentVO>(
            `SELECT ${COLS} FROM comments WHERE parent = $1 AND ${visible(includeBanned)} ORDER BY date`,
            [parent]
        );
    }

    async insert(db: Database, vo: Omit<CommentVO, "id" | "date"> & { date?: Date }): Promise<number> {
        const row = await db.queryOne<{ id: number }>(
            `INSERT INTO comments (author, post, date, content, parent)
             VALUES ($1, $2, COALESCE($3::timestamptz, CURRENT_TIMESTAMP), $4, $5) RETURNING id`,
            [vo.author, vo.post, vo.date ?? null, vo.content, vo.parent]
        );
        return row!.id;
    }

    async updateContent(db: Database, id: number, content: string): Promise<boolean> {
        return await db.exec(`UPDATE comments SET content = $2 WHERE id = $1`, [id, content]) > 0;
    }

    async delete(db: Database, id: number): Promise<boolean> {
        return await db.exec(`DELETE FROM comments WHERE id = $1`, [id]) > 0;
    }
}
