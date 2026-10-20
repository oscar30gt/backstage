import type { Database } from "../database.ts";
import { hideBanned, userNotBanned } from "./moderation.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "artists" table.
 *
 * Artists are users with an artist profile.
 *
 * | Column    | Type   | Constraints                 |
 * | --------- | ------ | --------------------------- |
 * | username  | text   | Primary, FK users(username) |
 * | biography | text   | Nullable                    |
 * | genres    | text[] | Default '{}'                |
 * | city      | text   | Nullable                    |
 */
export interface ArtistVO {

    /** Artist's @ (PK, FK) */
    username: string;

    /** Artist's biography */
    biography: string | null;

    /** Free-text genre tags, empty if the artist has no genres */
    genres: string[];

    /** City the artist is based in */
    city: string | null;
}


// ------- Data Access Object (DAO) class -----------------------------------------------


/** Columns of the "artists" table */
const COLS = "username, biography, genres, city";

/** Hides banned artists */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, userNotBanned("artists.username"));

/**
 * Data Access Object (DAO) for the "artists" table.
 * Utility class: every method is static and runs on the given connection.
 * Reads hide banned users and their content, unless includeBanned is true.
 */

export interface ArtistDAO {
    findByUsername(db: Database, username: string, includeBanned?: boolean): Promise<ArtistVO | null>;
    findAll(db: Database, includeBanned?: boolean): Promise<ArtistVO[]>;
    insert(db: Database, vo: ArtistVO): Promise<void>;
    update(db: Database, vo: ArtistVO): Promise<boolean>;
    delete(db: Database, username: string): Promise<boolean>;
}

class PgArtistDAO implements ArtistDAO {

    /** Finds an artist given its username, or null if there is none */
    async findByUsername(db: Database, username: string, includeBanned = false): Promise<ArtistVO | null> {
        return db.queryOne<ArtistVO>(
            `SELECT ${COLS} FROM artists WHERE username = $1 AND ${visible(includeBanned)}`,
            [username]
        );
    }

    /** Lists all artists, sorted by username */
    async findAll(db: Database, includeBanned = false): Promise<ArtistVO[]> {
        return db.query<ArtistVO>(`SELECT ${COLS} FROM artists WHERE ${visible(includeBanned)} ORDER BY username`);
    }

    /** Inserts a new artist. The user must already exist. */
    async insert(db: Database, vo: ArtistVO): Promise<void> {
        await db.exec(
            `INSERT INTO artists (username, biography, genres, city) VALUES ($1, $2, $3, $4)`,
            [vo.username, vo.biography, vo.genres, vo.city]
        );
    }

    /**
     * Updates an artist, identified by its username.
     * @returns whether the artist exists
     */
    async update(db: Database, vo: ArtistVO): Promise<boolean> {
        const count = await db.exec(
            `UPDATE artists SET biography = $2, genres = $3, city = $4 WHERE username = $1`,
            [vo.username, vo.biography, vo.genres, vo.city]
        );
        return count > 0;
    }

    /**
     * Deletes an artist profile given its username. The user is kept.
     * @returns whether the artist existed
     */
    async delete(db: Database, username: string): Promise<boolean> {
        return await db.exec(`DELETE FROM artists WHERE username = $1`, [username]) > 0;
    }
}

export const ArtistDAO: ArtistDAO = new PgArtistDAO();
