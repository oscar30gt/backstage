import type { Database } from "../../../lib/database.ts";
import type { PostMentionDAO } from "../../post_mentions.ts";
import { userNotBanned } from "../../../utils/moderation.ts";


/** PostgreSQL implementation of `PostMentionDAO`. */
export class PgPostMentionDAO implements PostMentionDAO {

    // ---- Writes ----

    async insertAll(db: Database, post: number, mentioned: string[]): Promise<string[]> {
        const rows = await db.query<{ mentioned: string }>(
            `WITH created AS (
                 INSERT INTO post_mentions (post, mentioned)
                 SELECT $1, artists.username FROM artists
                 WHERE artists.username = ANY($2) AND ${userNotBanned("artists.username")}
                 ON CONFLICT DO NOTHING
                 RETURNING mentioned
             )
             SELECT mentioned FROM created ORDER BY mentioned`,
            [post, mentioned]
        );
        return rows.map(r => r.mentioned);
    }
}
