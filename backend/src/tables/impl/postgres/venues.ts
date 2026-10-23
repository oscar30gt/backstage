import type { Database } from "../../../lib/database.ts";
import type { VenueDAO, VenueVO } from "../../venues.ts";
import { point } from "../../../utils/sql.ts";


/** Columns of the "venues" table. coordinates is read as a JSON object. */
const COLS = `id, name,
              json_build_object('latitude',  ST_Y(coordinates::geometry),
                                'longitude', ST_X(coordinates::geometry)) AS coordinates`;

/** PostgreSQL implementation of {@link VenueDAO}. */
export class PgVenueDAO implements VenueDAO {

    async findById(db: Database, id: number): Promise<VenueVO | null> {
        return db.queryOne<VenueVO>(`SELECT ${COLS} FROM venues WHERE id = $1`, [id]);
    }

    async findAll(db: Database): Promise<VenueVO[]> {
        return db.query<VenueVO>(`SELECT ${COLS} FROM venues ORDER BY name`);
    }

    async insert(db: Database, vo: Omit<VenueVO, "id">): Promise<number> {
        const row = await db.queryOne<{ id: number }>(
            `INSERT INTO venues (name, coordinates) VALUES ($1, ${point("$2", "$3")}) RETURNING id`,
            [vo.name, vo.coordinates.latitude, vo.coordinates.longitude]
        );
        return row!.id;
    }

    async update(db: Database, vo: VenueVO): Promise<boolean> {
        const count = await db.exec(
            `UPDATE venues SET name = $2, coordinates = ${point("$3", "$4")} WHERE id = $1`,
            [vo.id, vo.name, vo.coordinates.latitude, vo.coordinates.longitude]
        );
        return count > 0;
    }

    async delete(db: Database, id: number): Promise<boolean> {
        return await db.exec(`DELETE FROM venues WHERE id = $1`, [id]) > 0;
    }
}
