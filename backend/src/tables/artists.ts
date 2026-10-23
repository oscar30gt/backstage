import type { Database } from "../lib/database.ts";
import { PgArtistDAO } from "./impl/postgres/artists.ts";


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
export type ArtistVO = {

    /** Artist's @ (PK, FK) */
    username: string;

    /** Artist's biography */
    biography: string | null;

    /** Free-text genre tags, empty if the artist has no genres */
    genres: string[];

    /** City the artist is based in */
    city: string | null;
}


// ------- Data Access Object (DAO) ----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "artists" table.
 * Reads hide banned users and their content, unless includeBanned is true.
 */
export interface ArtistDAO {

    /** Finds an artist given its username, or null if there is none */
    findByUsername(db: Database, username: string, includeBanned?: boolean): Promise<ArtistVO | null>;

    /** Lists all artists, sorted by username */
    findAll(db: Database, includeBanned?: boolean): Promise<ArtistVO[]>;

    /**
     * Inserts a new artist. The user must already exist.
     * @throws DuplicateError if the user is already an artist
     */
    insert(db: Database, vo: ArtistVO): Promise<void>;

    /**
     * Updates an artist, identified by its username.
     * @returns whether the artist exists
     */
    update(db: Database, vo: ArtistVO): Promise<boolean>;

    /**
     * Deletes an artist profile given its username. The user is kept.
     * @returns whether the artist existed
     */
    delete(db: Database, username: string): Promise<boolean>;
}

/**
 * The DAO for the "artists" table: the instance to import and use.
 * Backed by PostgreSQL (see {@link PgArtistDAO}).
 */
export const ArtistDAO: ArtistDAO = new PgArtistDAO();
