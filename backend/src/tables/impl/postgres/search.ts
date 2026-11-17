import type { Database } from "../../../lib/database.ts";
import type { Search, SearchDAO, SearchHit, SearchPage } from "../../search.ts";
import { notBlockedEither, postNotBanned, userNotBanned } from "../../../utils/moderation.ts";
import { contains, point, startsWith } from "../../../utils/sql.ts";


/**
 * How well a text column matches the query, using the placeholders $1 (the query in lowercase), $2 (`contains`)
 * and $3 (`startsWith`): 3 when it is the query, 2 when it or one of its words starts with it,
 * 1 when it only contains it, and 0 when it doesn't.
 */
const matchScore = (column: string): string =>
    `CASE WHEN lower(${column}) = $1 THEN 3
          WHEN ${column} ILIKE $3 OR ${column} ILIKE '% ' || $3 THEN 2
          WHEN ${column} ILIKE $2 THEN 1
          ELSE 0 END`;

/** The username or the name of the user `u` contains the query ($2) */
const USER_MATCHES = `(u.username ILIKE $2 OR u.name ILIKE $2)`;

/** The artist of the post `p`, or one it mentions, not banned, matches the query */
const POST_ARTIST_MATCHES =
    `EXISTS (SELECT 1 FROM users u
             WHERE (u.username = p.owner OR u.username IN (SELECT m.artist FROM mentions m WHERE m.post = p.id))
               AND ${USER_MATCHES} AND NOT u.is_banned)`;

/** The viewer ($4) follows the artist in the given column. A null viewer follows nobody */
const viewerFollows = (column: string): string =>
    `EXISTS (SELECT 1 FROM following f WHERE f.follower = $4 AND f.artist = ${column})`;

/** The point dates are looked for around, from the placeholders $5 and $6 */
const CENTER = point("$5", "$6");

/**
 * Every result with its score, using the placeholders $1 to $7 (see `params`). How well the text matches
 * counts most, then what the viewer follows, likes or wants to go to. Popularity (followers, likes) only
 * breaks ties between results that match alike, as its logarithm grows slowly.
 * Dates are only looked for with a distance ($7): the upcoming ones, the closest first.
 * The posts and dates of the artists in a block with the viewer, in either direction, are left out.
 * Users are not: those that block the viewer are shown to it as "User not found" by the route.
 */
const HITS = `
    SELECT CASE WHEN a.username IS NULL THEN 'user' ELSE 'artist' END AS type, u.username AS key,
           GREATEST(${matchScore("u.username")}, ${matchScore("u.name")})
           + CASE WHEN a.username IS NULL THEN 0
                  ELSE 0.5 + 0.2 * ln(1 + (SELECT count(*) FROM following f WHERE f.artist = u.username)) END
           + CASE WHEN ${viewerFollows("u.username")} THEN 2 ELSE 0 END AS score
    FROM users u LEFT JOIN artists a ON a.username = u.username
    WHERE ${USER_MATCHES} AND NOT u.is_banned

    UNION ALL

    SELECT 'post', p.id::text,
           GREATEST(${matchScore("p.title")}, CASE WHEN ${POST_ARTIST_MATCHES} THEN 0.5 ELSE 0 END)
           + 0.2 * ln(1 + (SELECT count(*) FROM likes l WHERE l.post = p.id))
           + CASE WHEN EXISTS (SELECT 1 FROM likes l WHERE l.post = p.id AND l.username = $4) THEN 1.5 ELSE 0 END
           + CASE WHEN ${viewerFollows("p.owner")} THEN 2 ELSE 0 END
    FROM posts p
    WHERE (p.title ILIKE $2 OR ${POST_ARTIST_MATCHES}) AND ${userNotBanned("p.owner")} AND ${notBlockedEither("p.owner", 4)}

    UNION ALL

    SELECT 'date', c.id::text,
           2 - ST_Distance(c.venue_location, ${CENTER}) / GREATEST($7::float8, 1)
           + CASE WHEN EXISTS (SELECT 1 FROM wanna_go w WHERE w.concert = c.id AND w.username = $4) THEN 1.5 ELSE 0 END
           + CASE WHEN EXISTS (SELECT 1 FROM posts p WHERE p.id = c.post AND ${viewerFollows("p.owner")}) THEN 2 ELSE 0 END
    FROM concerts c
    WHERE $7::float8 IS NOT NULL AND c.start_time >= CURRENT_DATE
      AND ST_DWithin(c.venue_location, ${CENTER}, $7) AND ${postNotBanned("c.post")}
      AND ${notBlockedEither("(SELECT p.owner FROM posts p WHERE p.id = c.post)", 4)}`;

/** The values of the placeholders $1 to $7 of `HITS` */
const params = ({ query, near, viewer }: Search): unknown[] => [
    query.toLowerCase(), contains(query), startsWith(query), viewer,
    near?.center.latitude ?? null, near?.center.longitude ?? null, near?.maxDistance ?? null,
];

/** PostgreSQL implementation of `SearchDAO`. */
export class PgSearchDAO implements SearchDAO {

    // ---- Reads ----

    async rank(db: Database, search: Search): Promise<SearchPage> {
        // A single row, even after the last page, with the total and the results of the page.
        // Ties are sorted by type and key, so pages never repeat or skip a result
        const row = await db.queryOne<{ total: number; hits: { type: SearchHit["type"]; key: string }[] }>(
            `WITH ranked AS (
                 SELECT type, key, row_number() OVER (ORDER BY score DESC, type, key) AS position FROM (${HITS}) hits
             )
             SELECT (SELECT count(*) FROM ranked) AS total,
                    COALESCE((SELECT json_agg(json_build_object('type', type, 'key', key) ORDER BY position)
                              FROM ranked WHERE position > $8 AND position <= $8 + $9), '[]'::json) AS hits`,
            [...params(search), search.offset, search.limit]
        );
        const hits = row!.hits.map(({ type, key }): SearchHit =>
            type === "user" || type === "artist" ? { type, key } : { type, key: Number(key) });
        return { hits, total: row!.total };
    }
}
