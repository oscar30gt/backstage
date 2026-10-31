import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { ArtistDAO, ArtistVO } from "../../artists.ts";
import { hideBanned, userNotBanned } from "../../../utils/moderation.ts";


/** Columns of the "artists" table */
const COLS = "username, biography, genres, city";

/** Hides banned artists */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, userNotBanned("artists.username"));

/** PostgreSQL implementation of `ArtistDAO`. */
export class PgArtistDAO implements ArtistDAO {

    // ---- Reads ----

    async findByUsername(db: Database, username: string, includeBanned = false): Promise<ArtistVO | null> {
        return db.queryOne<ArtistVO>(
            `SELECT ${COLS} FROM artists WHERE username = $1 AND ${visible(includeBanned)}`,
            [username]
        );
    }

    async findAll(db: Database, includeBanned = false): Promise<ArtistVO[]> {
        return db.query<ArtistVO>(`SELECT ${COLS} FROM artists WHERE ${visible(includeBanned)} ORDER BY username`);
    }

    // ---- Writes ----

    async insert(db: Database, vo: ArtistVO): Promise<void> {
        const created = await db.exec(
            `INSERT INTO artists (username, biography, genres, city) VALUES ($1, $2, $3, $4)
             ON CONFLICT DO NOTHING`,
            [vo.username, vo.biography, vo.genres, vo.city]
        );
        if (created === 0) throw new DuplicateError(`Couldn't create artist "${vo.username}": the user already has an artist profile`);
    }
}
