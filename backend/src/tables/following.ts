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
export interface FollowingDAO {}

/**
 * The DAO for the "following" table: the instance to import and use.
 * Backed by PostgreSQL (see `PgFollowingDAO`).
 */
export const FollowingDAO: FollowingDAO = new PgFollowingDAO();
