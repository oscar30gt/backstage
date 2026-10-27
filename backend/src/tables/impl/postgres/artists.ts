import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { ArtistDAO, ArtistVO } from "../../artists.ts";
import { hideBanned, userNotBanned } from "../../../utils/moderation.ts";


/** Columns of the "artists" table */
const COLS = "username, biography, genres, city";

/** Hides banned artists */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, userNotBanned("artists.username"));

/** PostgreSQL implementation of {@link ArtistDAO}. */
export class PgArtistDAO implements ArtistDAO {

    async findByUsername(db: Database, username: string, includeBanned = false): Promise<ArtistVO | null> {
        return db.queryOne<ArtistVO>(
            `SELECT ${COLS} FROM artists WHERE username = $1 AND ${visible(includeBanned)}`,
            [username]
        );
    }

    async findAll(db: Database, includeBanned = false): Promise<ArtistVO[]> {
        return db.query<ArtistVO>(`SELECT ${COLS} FROM artists WHERE ${visible(includeBanned)} ORDER BY username`);
    }

    async insert(db: Database, vo: ArtistVO): Promise<void> {
        const created = await db.exec(
            `INSERT INTO artists (username, biography, genres, city) VALUES ($1, $2, $3, $4)
             ON CONFLICT DO NOTHING`,
            [vo.username, vo.biography, vo.genres, vo.city]
        );
        if (created === 0) throw new DuplicateError(`Couldn't create artist "${vo.username}": the user already has an artist profile`);
    }

    async update(db: Database, vo: ArtistVO): Promise<boolean> {
        const count = await db.exec(
            `UPDATE artists SET biography = $2, genres = $3, city = $4 WHERE username = $1`,
            [vo.username, vo.biography, vo.genres, vo.city]
        );
        return count > 0;
    }

    async delete(db: Database, username: string): Promise<boolean> {
        return await db.exec(`DELETE FROM artists WHERE username = $1`, [username]) > 0;
    }
}
