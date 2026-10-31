import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { VenueDAO, VenueFilter, VenueSearch, VenueVO } from "../../venues.ts";
import { point } from "../../../utils/sql.ts";


/** Columns of the "venues" table, with the coordinates as a { latitude, longitude } object */
const COLS = `venues.id, venues.name,
              json_build_object('latitude', ST_Y(venues.coordinates::geometry),
                                'longitude', ST_X(venues.coordinates::geometry)) AS coordinates`;

/** The venues a filter matches, using the placeholders $1 to $3 (see `filterParams`) */
const MATCHES = `($3::float8 IS NULL OR ST_DWithin(venues.coordinates, ${point("$1", "$2")}, $3))`;

/** The values of the placeholders $1 to $3 of `MATCHES` */
const filterParams = ({ near }: VenueFilter): unknown[] =>
    near === null ? [null, null, null] : [near.center.latitude, near.center.longitude, near.maxDistance];

/** PostgreSQL implementation of `VenueDAO`. */
export class PgVenueDAO implements VenueDAO {

    // ---- Reads ----

    async findById(db: Database, id: number): Promise<VenueVO | null> {
        return db.queryOne<VenueVO>(`SELECT ${COLS} FROM venues WHERE id = $1`, [id]);
    }

    async search(db: Database, search: VenueSearch): Promise<VenueVO[]> {
        // Names may repeat, so the page starts after the (name, id) of the cursor venue
        return db.query<VenueVO>(
            `SELECT ${COLS} FROM venues
             WHERE ${MATCHES}
               AND ($4::bigint IS NULL OR (venues.name, venues.id) > (SELECT v.name, v.id FROM venues v WHERE v.id = $4))
             ORDER BY venues.name, venues.id LIMIT $5`,
            [...filterParams(search), search.after, search.limit]
        );
    }

    async count(db: Database, filter: VenueFilter): Promise<number> {
        const row = await db.queryOne<{ count: number }>(`SELECT count(*) FROM venues WHERE ${MATCHES}`, filterParams(filter));
        return row!.count;
    }

    // ---- Writes ----

    async insert(db: Database, vo: VenueVO): Promise<void> {
        const created = await db.exec(
            `INSERT INTO venues (id, name, coordinates) VALUES ($1, $2, ${point("$3", "$4")})
             ON CONFLICT DO NOTHING`,
            [vo.id, vo.name, vo.coordinates.latitude, vo.coordinates.longitude]
        );
        if (created === 0) throw new DuplicateError(`Couldn't create venue ${vo.id}: there is already a venue with that id`);
    }

    async delete(db: Database, id: number): Promise<boolean> {
        return await db.exec(`DELETE FROM venues WHERE id = $1`, [id]) > 0;
    }
}
