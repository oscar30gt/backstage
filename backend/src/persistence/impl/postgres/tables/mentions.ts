import type { PgTransaction } from "../database.ts";
import type { MentionDAO } from "../../../tables/mentions.ts";
import { userNotBanned } from "../utils/moderation.ts";


/** PostgreSQL implementation of `MentionDAO`. */
export class PgMentionDAO implements MentionDAO {

    // ---- Writes ----

    async insertAll(t: PgTransaction, post: number, artists: string[]): Promise<string[]> {
        const rows = await t.query<{ artist: string }>(
            `WITH created AS (
                 INSERT INTO mentions (post, artist)
                 SELECT $1, artists.username FROM artists
                 WHERE artists.username = ANY($2) AND ${userNotBanned("artists.username")}
                   AND NOT EXISTS (SELECT 1 FROM blocked b JOIN posts p ON p.owner = b.blocked
                                   WHERE p.id = $1 AND b.username = artists.username)
                 ON CONFLICT DO NOTHING
                 RETURNING artist
             )
             SELECT artist FROM created ORDER BY artist`,
            [post, artists]
        );
        return rows.map(r => r.artist);
    }
}
