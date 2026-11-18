import type { Database } from "../lib/database.ts";
import { PgFollowingDAO } from "./impl/postgres/following.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "following" table.
 *
 * Users following artists (N:M between users and artists).
 * An artist cannot follow themselves.
 *
 * | Column        | Type        | Constraints                   |
 * | ------------- | ----------- | ----------------------------- |
 * | follower      | text        | Primary, FK users(username)   |
 * | artist        | text        | Primary, FK artists(username) |
 * | creation_date | timestamptz | Default CURRENT_TIMESTAMP     |
 */
export type FollowingVO = {

    /** Username of the user who follows (PK, FK) */
    follower: string;

    /** Username of the followed artist (PK, FK) */
    artist: string;

    /** When the user started following the artist */
    creationDate: Date;
}


// ------- Data Access Object (DAO) ----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "following" table.
 * The lists of follows are read through `UserDAO.search` (follows and followedBy).
 */
export interface FollowingDAO {

    // ---- Reads ----

    /** Whether a user follows an artist */
    exists(db: Database, follower: string, artist: string): Promise<boolean>;

    // ---- Writes ----

    /**
     * Makes a user follow an artist, from now on.
     * @returns true if inserted, false if the user already follows the artist
     */
    insert(db: Database, follower: string, artist: string): Promise<boolean>;

    /**
     * Makes a user stop following an artist.
     * @returns true if deleted, false if the user does not follow the artist
     */
    delete(db: Database, follower: string, artist: string): Promise<boolean>;
}

/**
 * The DAO for the "following" table: the instance to import and use.
 * Backed by PostgreSQL (see `PgFollowingDAO`).
 */
export const FollowingDAO: FollowingDAO = new PgFollowingDAO();
