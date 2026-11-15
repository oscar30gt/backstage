import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import { GENRES, type Genre } from "../../../lib/genres.ts";
import { FAVORITE_GENRE_WEIGHT, OTHER_GENRE_WEIGHT, type GenreAffinityDAO, type GenreAffinityVO } from "../../genre_affinity.ts";


/** PostgreSQL implementation of `GenreAffinityDAO`. */
export class PgGenreAffinityDAO implements GenreAffinityDAO {

    // ---- Reads ----

    async findByUsername(db: Database, username: string): Promise<GenreAffinityVO[]> {
        return db.query<GenreAffinityVO>(
            `SELECT username, genre, weight FROM genre_affinity WHERE username = $1 ORDER BY genre`,
            [username]
        );
    }

    // ---- Writes ----

    async insertInitial(db: Database, username: string, favorites: Genre[]): Promise<void> {
        // One row per genre of the backend list, which decides the rows
        const weights = GENRES.map(genre => favorites.includes(genre) ? FAVORITE_GENRE_WEIGHT : OTHER_GENRE_WEIGHT);
        const created = await db.exec(
            `INSERT INTO genre_affinity (username, genre, weight)
             SELECT $1, g, w FROM unnest($2::text[], $3::real[]) AS t(g, w)
             ON CONFLICT DO NOTHING`,
            [username, GENRES, weights]
        );
        if (created === 0) throw new DuplicateError(`Couldn't create the genres of "${username}": the user already has them`);
    }
}
