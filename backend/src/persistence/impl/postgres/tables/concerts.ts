import type { PgTransaction } from "../database.ts";
import type { ConcertDAO, ConcertFilter, ConcertSearch, ConcertVO, NewConcert } from "../../../tables/concerts.ts";
import { hideBanned, notBlockedBy, postNotBanned } from "../utils/moderation.ts";
import { point } from "../utils/sql.ts";


/** Format of the times: the local time of the venue, without time zone */
const TIME_FORMAT = `'YYYY-MM-DD"T"HH24:MI:SS'`;

/** Columns of the "concerts" table, with the times as text and the venue columns as a `VenueInfo` object */
const COLS = `concerts.id, concerts.post,
    json_build_object(
        'name', concerts.venue_name,
        'location', CASE WHEN concerts.venue_location IS NULL THEN NULL
                         ELSE json_build_object('latitude', ST_Y(concerts.venue_location::geometry),
                                                'longitude', ST_X(concerts.venue_location::geometry)) END,
        'meta', concerts.venue_meta) AS venue,
    to_char(concerts.start_time, ${TIME_FORMAT}) AS "startTime",
    to_char(concerts.end_time, ${TIME_FORMAT}) AS "endTime",
    concerts.min_price AS "minPrice", concerts.max_price AS "maxPrice", concerts.tickets_url AS "ticketsUrl"`;

/**
 * The concerts a filter matches, using the placeholders $1 to $6 (see `filterParams`).
 * Concerts at venues without location (custom venues) are never near a point.
 * Days are those of the venue: a concert starts on a day from its 00:00 until the next one.
 */
const MATCHES =
    `($1::bigint IS NULL OR concerts.post = $1)
     AND ($4::float8 IS NULL OR ST_DWithin(concerts.venue_location, ${point("$2", "$3")}, $4))
     AND ($5::date IS NULL OR concerts.start_time >= $5::date)
     AND ($6::date IS NULL OR concerts.start_time < $6::date + 1)
     AND ${postNotBanned("concerts.post")}`;

/** The artist of the concert: the owner of its post */
const OWNER = `(SELECT p.owner FROM posts p WHERE p.id = concerts.post)`;

/** The values of the placeholders $1 to $6 of `MATCHES` */
const filterParams = ({ post, near, startsFrom, startsUntil }: ConcertFilter): unknown[] => [
    post,
    near?.center.latitude ?? null, near?.center.longitude ?? null, near?.maxDistance ?? null,
    startsFrom, startsUntil,
];

/** PostgreSQL implementation of `ConcertDAO`. */
export class PgConcertDAO implements ConcertDAO {

    // ---- Reads ----

    async findById(t: PgTransaction, id: number, includeBanned = false, viewer: string | null = null): Promise<ConcertVO | null> {
        return t.queryOne<ConcertVO>(
            `SELECT ${COLS} FROM concerts
             WHERE concerts.id = $1 AND ${hideBanned(includeBanned, postNotBanned("concerts.post"))} AND ${notBlockedBy(OWNER, 2)}`,
            [id, viewer]
        );
    }

    async findAllById(t: PgTransaction, ids: number[], viewer: string | null = null): Promise<ConcertVO[]> {
        if (ids.length === 0) return [];
        return t.query<ConcertVO>(
            `SELECT ${COLS} FROM concerts
             WHERE concerts.id = ANY($1::bigint[]) AND ${postNotBanned("concerts.post")} AND ${notBlockedBy(OWNER, 2)}`,
            [ids, viewer]
        );
    }

    async search(t: PgTransaction, search: ConcertSearch, viewer: string | null = null): Promise<ConcertVO[]> {
        // Times may repeat, so the page starts after the (start time, id) of the cursor concert
        return t.query<ConcertVO>(
            `SELECT ${COLS} FROM concerts
             WHERE ${MATCHES} AND ${notBlockedBy(OWNER, 9)}
               AND ($7::bigint IS NULL OR (concerts.start_time, concerts.id) > (SELECT c.start_time, c.id FROM concerts c WHERE c.id = $7))
             ORDER BY concerts.start_time, concerts.id LIMIT $8`,
            [...filterParams(search), search.after, search.limit, viewer]
        );
    }

    async count(t: PgTransaction, filter: ConcertFilter, viewer: string | null = null): Promise<number> {
        const row = await t.queryOne<{ count: number }>(
            `SELECT count(*) FROM concerts WHERE ${MATCHES} AND ${notBlockedBy(OWNER, 7)}`,
            [...filterParams(filter), viewer]
        );
        return row!.count;
    }

    // ---- Writes ----

    async insertAll(t: PgTransaction, concerts: NewConcert[]): Promise<number[]> {
        // One array per column, unnested back into rows. The ids are sorted as the posts list them.
        // Metas go as text, as node-postgres doesn't send arrays of objects as jsonb[]
        const rows = await t.query<{ id: number }>(
            `WITH inserted AS (
                 INSERT INTO concerts (post, start_time, end_time, min_price, max_price, tickets_url,
                                       venue_name, venue_location, venue_meta)
                 SELECT c.post, c.start_time, c.end_time, c.min_price, c.max_price, c.tickets_url, c.venue_name,
                        CASE WHEN c.lat IS NULL THEN NULL ELSE ${point("c.lat", "c.lng")} END,
                        c.venue_meta::jsonb
                 FROM unnest($1::bigint[], $2::timestamp[], $3::timestamp[], $4::smallint[], $5::smallint[], $6::text[],
                             $7::text[], $8::float8[], $9::float8[], $10::text[])
                      AS c(post, start_time, end_time, min_price, max_price, tickets_url, venue_name, lat, lng, venue_meta)
                 RETURNING id, start_time
             )
             SELECT id FROM inserted ORDER BY start_time, id`,
            [
                concerts.map(c => c.post),
                concerts.map(c => c.startTime),
                concerts.map(c => c.endTime),
                concerts.map(c => c.minPrice),
                concerts.map(c => c.maxPrice),
                concerts.map(c => c.ticketsUrl),
                concerts.map(c => c.venue.name),
                concerts.map(c => c.venue.location?.latitude ?? null),
                concerts.map(c => c.venue.location?.longitude ?? null),
                concerts.map(c => c.venue.meta === null ? null : JSON.stringify(c.venue.meta)),
            ]
        );
        return rows.map(row => row.id);
    }
}
