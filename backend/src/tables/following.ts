import type { Database } from "../lib/database.ts";
import { PgFollowingDAO } from "./impl/postgres/following.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "following" table.
 *
 * Users following artists (N:M between users and artists).
 * An artist cannot follow themselves.
 *
 * | Column   | Type        | Constraints                   |
 * | -------- | ----------- | ----------------------------- |
 * | follower | text        | Primary, FK users(username)   |
 * | followed | text        | Primary, FK artists(username) |
 * | date     | timestamptz | Default CURRENT_TIMESTAMP     |
 */
export type FollowingVO = {

    /** Username of the user who follows (PK, FK) */
    follower: string;

    /** Username of the followed artist (PK, FK) */
    followed: string;

    /** When the user started following the artist */
    date: Date;
}


// ------- Data Access Object (DAO) ----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "following" table.
 * Reads hide banned users and their content, unless includeBanned is true.
 */
export interface FollowingDAO {
    
    /** Lists the artists a user follows, most recent first */
    findByFollower(db: Database, follower: string, includeBanned?: boolean): Promise<FollowingVO[]>;

    /** Lists the followers of an artist, most recent first */
    findByFollowed(db: Database, followed: string, includeBanned?: boolean): Promise<FollowingVO[]>;

    /** Checks whether a user follows an artist */
    exists(db: Database, follower: string, followed: string, includeBanned?: boolean): Promise<boolean>;

    /**
     * Makes a user follow an artist. date defaults to the current time.
     * @throws DuplicateError if the follower already follows the artist
     */
    insert(db: Database, vo: Omit<FollowingVO, "date"> & { date?: Date }): Promise<void>;

    /**
     * Makes a user stop following an artist.
     * @returns whether the user was following the artist
     */
    delete(db: Database, follower: string, followed: string): Promise<boolean>;
}

/**
 * The DAO for the "following" table: the instance to import and use.
 * Backed by PostgreSQL (see {@link PgFollowingDAO}).
 */
export const FollowingDAO: FollowingDAO = new PgFollowingDAO();
