import type { Database } from "../../../lib/database.ts";
import type { AuthoredComment, AuthorCommentSearch, CommentDAO, CommentDetails, CommentFilter, CommentSearch, NewComment } from "../../comments.ts";
import { hideBanned, notBlockedBy, userNotBanned } from "../../../utils/moderation.ts";


/** Columns of the "comments" table */
const COLS = `comments.id, comments.author, comments.post, comments.creation_date AS "creationDate", comments.content, comments.parent`;

/** Whether the comment's author is an artist */
const AUTHOR_IS_ARTIST = `EXISTS (SELECT 1 FROM artists WHERE artists.username = comments.author) AS "authorIsArtist"`;

/** Columns of the "comments" table, plus its number of replies, whether its author is an artist and the owner of its post. Needs "posts" joined */
const DETAILS = `${COLS}, ${AUTHOR_IS_ARTIST},
    (SELECT count(*) FROM comments r WHERE r.parent = comments.id AND ${userNotBanned("r.author")}) AS replies,
    posts.owner AS "postOwner"`;

/** The comments with their posts */
const FROM = `comments JOIN posts ON posts.id = comments.post`;

/** Hides the comments of banned users, and those on the posts of banned artists. Needs "posts" joined */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, userNotBanned("comments.author"), userNotBanned("posts.owner"));

/** The comments a filter matches, using the placeholders $1 and $2 (see `filterParams`). Needs "posts" joined */
const MATCHES = `comments.post = $1 AND comments.parent IS NOT DISTINCT FROM $2::bigint AND ${visible(false)}`;

/** The values of the placeholders $1 and $2 of `MATCHES` */
const filterParams = ({ post, parent }: CommentFilter): unknown[] => [post, parent];

/** PostgreSQL implementation of `CommentDAO`. */
export class PgCommentDAO implements CommentDAO {

    // ---- Reads ----

    async findById(db: Database, id: number, includeBanned = false, viewer: string | null = null): Promise<CommentDetails | null> {
        return db.queryOne<CommentDetails>(
            `SELECT ${DETAILS} FROM ${FROM}
             WHERE comments.id = $1 AND ${visible(includeBanned)} AND ${notBlockedBy("comments.author", 2)}`,
            [id, viewer]
        );
    }

    async search(db: Database, search: CommentSearch, viewer: string | null = null): Promise<CommentDetails[]> {
        return db.query<CommentDetails>(
            `SELECT ${DETAILS} FROM ${FROM}
             WHERE ${MATCHES} AND ${notBlockedBy("comments.author", 5)} AND ($3::bigint IS NULL OR comments.id > $3)
             ORDER BY comments.id LIMIT $4`,
            [...filterParams(search), search.after, search.limit, viewer]
        );
    }

    async count(db: Database, filter: CommentFilter, viewer: string | null = null): Promise<number> {
        const row = await db.queryOne<{ count: number }>(
            `SELECT count(*) FROM ${FROM} WHERE ${MATCHES} AND ${notBlockedBy("comments.author", 3)}`,
            [...filterParams(filter), viewer]
        );
        return row!.count;
    }

    async searchByAuthor(db: Database, search: AuthorCommentSearch): Promise<CommentDetails[]> {
        return db.query<CommentDetails>(
            `SELECT ${DETAILS} FROM ${FROM}
             WHERE comments.author = $1 AND ${visible(false)} AND ($2::bigint IS NULL OR comments.id > $2)
             ORDER BY comments.id LIMIT $3`,
            [search.author, search.after, search.limit]
        );
    }

    async countByAuthor(db: Database, author: string): Promise<number> {
        const row = await db.queryOne<{ count: number }>(
            `SELECT count(*) FROM ${FROM} WHERE comments.author = $1 AND ${visible(false)}`,
            [author]
        );
        return row!.count;
    }

    // ---- Writes ----

    async insert(db: Database, comment: NewComment): Promise<AuthoredComment> {
        const row = await db.queryOne<AuthoredComment>(
            `INSERT INTO comments (author, post, content, parent) VALUES ($1, $2, $3, $4) RETURNING ${COLS}, ${AUTHOR_IS_ARTIST}`,
            [comment.author, comment.post, comment.content, comment.parent]
        );
        return row!;
    }

    async delete(db: Database, id: number): Promise<boolean> {
        return await db.exec(`DELETE FROM comments WHERE id = $1`, [id]) > 0;
    }
}
