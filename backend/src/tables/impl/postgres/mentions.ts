import type { Database } from "../../../lib/database.ts";
import type { MentionDAO } from "../../mentions.ts";
import { userNotBanned } from "../../../utils/moderation.ts";


/** PostgreSQL implementation of `MentionDAO`. */
export class PgMentionDAO implements MentionDAO {

    // ---- Writes ----

    async insertAll(db: Database, post: number, artists: string[]): Promise<string[]> {
        const rows = await db.query<{ artist: string }>(
            `WITH created AS (
                 INSERT INTO mentions (post, artist)
                 SELECT $1, artists.username FROM artists
                 WHERE artists.username = ANY($2) AND ${userNotBanned("artists.username")}
                 ON CONFLICT DO NOTHING
                 RETURNING artist
             )
             SELECT artist FROM created ORDER BY artist`,
            [post, artists]
        );
        return rows.map(r => r.artist);
    }
}
