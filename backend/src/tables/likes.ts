import type { Database } from "../lib/database.ts";
import { PgLikeDAO } from "./impl/postgres/likes.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "likes" table.
 *
 * Users liking posts (N:M). A user can like a post only once.
 *
 * | Column        | Type        | Constraints                 |
 * | ------------- | ----------- | --------------------------- |
 * | username      | text        | Primary, FK users(username) |
 * | post          | int8        | Primary, FK posts(id)       |
 * | creation_date | timestamptz | Default CURRENT_TIMESTAMP   |
 */
export type LikeVO = {

    /** Username of the user who likes the post (PK, FK) */
    username: string;

    /** ID of the liked post (PK, FK) */
    post: number;

    /** When the post was liked */
    creationDate: Date;
}


// ------- Data Access Object (DAO) ----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "likes" table.
 * The users that like a post are read through `UserDAO.search` (likes).
 */
export interface LikeDAO {

    // ---- Reads ----

    /** Whether a user likes a post */
    exists(db: Database, username: string, post: number): Promise<boolean>;

    // ---- Writes ----

    /**
     * Makes a user like a post, from now on.
     * @returns true if inserted, false if the user already likes the post
     */
    insert(db: Database, username: string, post: number): Promise<boolean>;

    /**
     * Makes a user stop liking a post.
     * @returns true if deleted, false if the user does not like the post
     */
    delete(db: Database, username: string, post: number): Promise<boolean>;
}

/**
 * The DAO for the "likes" table: the instance to import and use.
 * Backed by PostgreSQL (see `PgLikeDAO`).
 */
export const LikeDAO: LikeDAO = new PgLikeDAO();
