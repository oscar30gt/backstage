import type { Database } from "../../../lib/database.ts";
import type { ConcertDAO, ConcertFilter, ConcertSearch, ConcertVO, NewConcert } from "../../concerts.ts";
import { hideBanned, postNotBanned } from "../../../utils/moderation.ts";
import { point } from "../../../utils/sql.ts";


/** Format of the times: the local time of the venue, without time zone */
const TIME_FORMAT = `'YYYY-MM-DD"T"HH24:MI:SS'`;

/** Columns of the "concerts" table, with the times as text */
const COLS = `concerts.id, concerts.post, concerts.venue,
    to_char(concerts.start_time, ${TIME_FORMAT}) AS "startTime",
    to_char(concerts.end_time, ${TIME_FORMAT}) AS "endTime",
    concerts.min_price AS "minPrice", concerts.max_price AS "maxPrice", concerts.tickets_url AS "ticketsUrl"`;

/**
 * The concerts a filter matches, using the placeholders $1 to $7 (see `filterParams`).
 * Concerts without venue are never near a point.
 * Days are those of the venue: a concert starts on a day from its 00:00 until the next one.
 */
const MATCHES =
    `($1::bigint IS NULL OR concerts.post = $1)
     AND ($2::bigint IS NULL OR concerts.venue = $2)
     AND ($5::float8 IS NULL OR EXISTS (SELECT 1 FROM venues v
                                        WHERE v.id = concerts.venue AND ST_DWithin(v.coordinates, ${point("$3", "$4")}, $5)))
     AND ($6::date IS NULL OR concerts.start_time >= $6::date)
     AND ($7::date IS NULL OR concerts.start_time < $7::date + 1)
     AND ${postNotBanned("concerts.post")}`;

/** The values of the placeholders $1 to $7 of `MATCHES` */
const filterParams = ({ post, venue, near, startsFrom, startsUntil }: ConcertFilter): unknown[] => [
    post, venue,
    near?.center.latitude ?? null, near?.center.longitude ?? null, near?.maxDistance ?? null,
    startsFrom, startsUntil,
];

/** PostgreSQL implementation of `ConcertDAO`. */
export class PgConcertDAO implements ConcertDAO {

    // ---- Reads ----

    async findById(db: Database, id: number, includeBanned = false): Promise<ConcertVO | null> {
        return db.queryOne<ConcertVO>(
            `SELECT ${COLS} FROM concerts WHERE concerts.id = $1 AND ${hideBanned(includeBanned, postNotBanned("concerts.post"))}`,
            [id]
        );
    }

    async findAllById(db: Database, ids: number[]): Promise<ConcertVO[]> {
        if (ids.length === 0) return [];
        return db.query<ConcertVO>(
            `SELECT ${COLS} FROM concerts WHERE concerts.id = ANY($1::bigint[]) AND ${postNotBanned("concerts.post")}`,
            [ids]
        );
    }

    async search(db: Database, search: ConcertSearch): Promise<ConcertVO[]> {
        // Times may repeat, so the page starts after the (start time, id) of the cursor concert
        return db.query<ConcertVO>(
            `SELECT ${COLS} FROM concerts
             WHERE ${MATCHES}
               AND ($8::bigint IS NULL OR (concerts.start_time, concerts.id) > (SELECT c.start_time, c.id FROM concerts c WHERE c.id = $8))
             ORDER BY concerts.start_time, concerts.id LIMIT $9`,
            [...filterParams(search), search.after, search.limit]
        );
    }

    async count(db: Database, filter: ConcertFilter): Promise<number> {
        const row = await db.queryOne<{ count: number }>(`SELECT count(*) FROM concerts WHERE ${MATCHES}`, filterParams(filter));
        return row!.count;
    }

    // ---- Writes ----

    async insertAll(db: Database, concerts: NewConcert[]): Promise<number[]> {
        // One array per column, unnested back into rows. The ids are sorted as the posts list them
        const rows = await db.query<{ id: number }>(
            `WITH inserted AS (
                 INSERT INTO concerts (post, venue, start_time, end_time, min_price, max_price, tickets_url)
                 SELECT * FROM unnest($1::bigint[], $2::bigint[], $3::timestamp[], $4::timestamp[],
                                      $5::smallint[], $6::smallint[], $7::text[])
                 RETURNING id, start_time
             )
             SELECT id FROM inserted ORDER BY start_time, id`,
            [
                concerts.map(c => c.post),
                concerts.map(c => c.venue),
                concerts.map(c => c.startTime),
                concerts.map(c => c.endTime),
                concerts.map(c => c.minPrice),
                concerts.map(c => c.maxPrice),
                concerts.map(c => c.ticketsUrl),
            ]
        );
        return rows.map(row => row.id);
    }
}
