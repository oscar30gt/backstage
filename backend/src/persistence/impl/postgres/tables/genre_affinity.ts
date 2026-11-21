import type { PgTransaction } from "../database.ts";
import { GENRES, type Genre } from "../../../../lib/genres.ts";
import { FAVORITE_GENRE_WEIGHT, OTHER_GENRE_WEIGHT, type GenreAffinityDAO, type GenreAffinityVO } from "../../../tables/genre_affinity.ts";


/** PostgreSQL implementation of `GenreAffinityDAO`. */
export class PgGenreAffinityDAO implements GenreAffinityDAO {

    // ---- Reads ----

    async findByUsername(t: PgTransaction, username: string): Promise<GenreAffinityVO[]> {
        return t.query<GenreAffinityVO>(
            `SELECT username, genre, weight FROM genre_affinity WHERE username = $1 ORDER BY genre`,
            [username]
        );
    }

    // ---- Writes ----

    async insertInitial(t: PgTransaction, username: string, favorites: Genre[]): Promise<boolean> {
        // One row per genre of the backend list, which decides the rows
        const weights = GENRES.map(genre => favorites.includes(genre) ? FAVORITE_GENRE_WEIGHT : OTHER_GENRE_WEIGHT);
        return await t.exec(
            `INSERT INTO genre_affinity (username, genre, weight)
             SELECT $1, g, w FROM unnest($2::text[], $3::real[]) AS t(g, w)
             ON CONFLICT DO NOTHING`,
            [username, GENRES, weights]
        ) > 0;
    }
}
