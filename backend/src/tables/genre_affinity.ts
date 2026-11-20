import type { Database } from "../lib/database.ts";
import { GENRES, type Genre } from "../lib/genres.ts";
import { PgGenreAffinityDAO } from "./impl/postgres/genre_affinity.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "genre_affinity" table.
 *
 * How much each user likes each genre (the genre -> weight map of the recommendations).
 * Every user has one row per genre, and the weights of a user always sum 100.
 * They are only changed by the triggers of the database, as a side effect of likes, wanna go and been.
 *
 * | Column   | Type  | Constraints                 |
 * | -------- | ----- | --------------------------- |
 * | username | text  | Primary, FK users(username) |
 * | genre    | genre | Primary                     |
 * | weight   | real  | 0 or more, a user's sum 100 |
 */
export type GenreAffinityVO = {

    /** Username of the user (PK, FK) */
    username: string;

    /** One of the genres of the app (PK) */
    genre: Genre;

    /** How much the user likes the genre, from 0 to 100 */
    weight: number;
}

/** Initial weight of each of the 3 favorite genres chosen at sign up */
export const FAVORITE_GENRE_WEIGHT = 25;

/** Number of favorite genres chosen at sign up */
export const FAVORITE_GENRES = 3;

/** Initial weight of each genre that is not a favorite: they share what the favorites leave, so the sum is 100 */
export const OTHER_GENRE_WEIGHT = (100 - FAVORITE_GENRES * FAVORITE_GENRE_WEIGHT) / (GENRES.length - FAVORITE_GENRES);


// ------- Data Access Object (DAO) ----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "genre_affinity" table.
 * There is no update or delete: the triggers of the database change the weights, and deleting the user deletes its rows.
 */
export interface GenreAffinityDAO {

    // ---- Reads ----

    /** The weights of a user, one per genre sorted by genre, or [] if it has none */
    findByUsername(db: Database, username: string): Promise<GenreAffinityVO[]>;

    // ---- Writes ----

    /**
     * Creates the 22 rows of a user that just signed up, with `FAVORITE_GENRE_WEIGHT` for its favorites
     * and `OTHER_GENRE_WEIGHT` for the rest. The weights only change through the triggers of the database.
     * @returns true if inserted, false if the user already has them
     */
    insertInitial(db: Database, username: string, favorites: Genre[]): Promise<boolean>;
}

/**
 * The DAO for the "genre_affinity" table: the instance to import and use.
 * Backed by PostgreSQL (see `PgGenreAffinityDAO`).
 */
export const GenreAffinityDAO: GenreAffinityDAO = new PgGenreAffinityDAO();
