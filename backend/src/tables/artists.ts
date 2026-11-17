import type { Database } from "../lib/database.ts";
import type { Genre } from "../lib/genres.ts";
import { PgArtistDAO } from "./impl/postgres/artists.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "artists" table.
 *
 * Artists are users with an artist profile.
 *
 * | Column    | Type    | Constraints                 |
 * | --------- | ------- | --------------------------- |
 * | username  | text    | Primary, FK users(username) |
 * | biography | text    | Nullable                    |
 * | genres    | genre[] | Default '{}'                |
 * | city      | text    | Nullable                    |
 */
export type ArtistVO = {

    /** Artist's @ (PK, FK) */
    username: string;

    /** Artist's biography */
    biography: string | null;

    /** Genres of the artist, each one of the genres of the app. Empty if the artist has no genres */
    genres: Genre[];

    /** City the artist is based in */
    city: string | null;
}


/** An artist, plus its number of followers (banned ones are not counted) */
export type ArtistDetails = ArtistVO & {
    followers: number;
};


/**
 * The fields an artist can change on their own profile. Missing ones stay as they are.
 * null empties the field.
 */
export type ArtistChanges = {
    biography?: string | null;
    genres?: Genre[];
    city?: string | null;
};


/** The artists a search matches, on every page */
export type ArtistFilter = {

    /** Text that the username or the name of the user must contain, ignoring case. Null to list everyone */
    query: string | null;

    /** Only artists with at least one of these genres. Null to list every genre */
    genres: Genre[] | null;

    /** Only banned (true) or not banned (false) artists. Missing to list both */
    isBanned?: boolean;
}

/** A search of artists, one page at a time */
export type ArtistSearch = ArtistFilter & {

    /** Maximum number of artists in the page */
    limit: number;

    /** Username after which the page starts, or null for the first page */
    after: string | null;
}


// ------- Data Access Object (DAO) ----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "artists" table.
 * Reads hide banned users and their content, unless includeBanned is true.
 * They take the username of the viewer (the user making the request), and hide from it the artists that block it.
 * Without one (null), none are hidden.
 */
export interface ArtistDAO {

    // ---- Reads ----

    /** Finds an artist given its username, or null if there is none */
    findByUsername(db: Database, username: string, includeBanned?: boolean, viewer?: string | null): Promise<ArtistDetails | null>;

    /** Whether the user has an artist profile, banned or not. Cheaper than `findByUsername` */
    exists(db: Database, username: string): Promise<boolean>;

    /**
     * Lists the artists that match the search, sorted by username, one page at a time.
     * @returns the list of artists
     */
    search(db: Database, search: ArtistSearch, includeBanned?: boolean, viewer?: string | null): Promise<ArtistDetails[]>;

    /**
     * Counts the artists that match the filter, on every page.
     * @returns the number of artists
     */
    count(db: Database, filter: ArtistFilter, includeBanned?: boolean, viewer?: string | null): Promise<number>;

    // ---- Writes ----

    /**
     * Inserts a new artist. The user must already exist.
     * @throws DuplicateError if the user is already an artist
     */
    insert(db: Database, vo: ArtistVO): Promise<void>;

    /**
     * Updates only the given fields of an artist, in a single query.
     * @returns the updated artist, or null if the user is not an artist
     */
    update(db: Database, username: string, changes: ArtistChanges): Promise<ArtistDetails | null>;
}

/**
 * The DAO for the "artists" table: the instance to import and use.
 * Backed by PostgreSQL (see `PgArtistDAO`).
 */
export const ArtistDAO: ArtistDAO = new PgArtistDAO();
