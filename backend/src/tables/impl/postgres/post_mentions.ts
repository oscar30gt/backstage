import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { PostMentionDAO, PostMentionVO } from "../../post_mentions.ts";
import { hideBanned, postNotBanned, userNotBanned } from "../../../utils/moderation.ts";


/** Columns of the "post_mentions" table */
const COLS = "post, mentioned";

/** Hides the mentions of banned artists and the mentions in posts by banned artists */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, postNotBanned("post_mentions.post"), userNotBanned("post_mentions.mentioned"));

/** PostgreSQL implementation of {@link PostMentionDAO}. */
export class PgPostMentionDAO implements PostMentionDAO {

    async findByPost(db: Database, post: number, includeBanned = false): Promise<PostMentionVO[]> {
        return db.query<PostMentionVO>(
            `SELECT ${COLS} FROM post_mentions WHERE post = $1 AND ${visible(includeBanned)} ORDER BY mentioned`,
            [post]
        );
    }

    async findByMentioned(db: Database, mentioned: string, includeBanned = false): Promise<PostMentionVO[]> {
        return db.query<PostMentionVO>(
            `SELECT ${COLS} FROM post_mentions WHERE mentioned = $1 AND ${visible(includeBanned)} ORDER BY post DESC`,
            [mentioned]
        );
    }

    async insert(db: Database, vo: PostMentionVO): Promise<void> {
        const created = await db.exec(`INSERT INTO post_mentions (post, mentioned) VALUES ($1, $2)
             ON CONFLICT DO NOTHING`, [vo.post, vo.mentioned]);
        if (created === 0) throw new DuplicateError(`Couldn't create mention: post ${vo.post} already mentions "${vo.mentioned}"`);
    }

    async delete(db: Database, post: number, mentioned: string): Promise<boolean> {
        return await db.exec(
            `DELETE FROM post_mentions WHERE post = $1 AND mentioned = $2`,
            [post, mentioned]
        ) > 0;
    }
}
