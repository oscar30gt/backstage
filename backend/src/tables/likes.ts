import type { Database } from "../lib/database.ts";
import { PgLikeDAO } from "./impl/postgres/likes.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "likes" table.
 *
 * Users liking posts (N:M). A user can like a post only once.
 *
 * | Column | Type        | Constraints                 |
 * | ------ | ----------- | --------------------------- |
 * | liker  | text        | Primary, FK users(username) |
 * | liked  | int8        | Primary, FK posts(id)       |
 * | date   | timestamptz | Default CURRENT_TIMESTAMP   |
 */
export type LikeVO = {

    /** Username of the user who likes the post (PK, FK) */
    liker: string;

    /** ID of the liked post (PK, FK) */
    liked: number;

    /** When the post was liked */
    date: Date;
}


// ------- Data Access Object (DAO) ----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "likes" table.
 * Reads hide banned users and their content, unless includeBanned is true.
 */
export interface LikeDAO {

    /** Lists the likes of a post, most recent first */
    findByPost(db: Database, post: number, includeBanned?: boolean): Promise<LikeVO[]>;

    /** Lists the likes of a user, most recent first */
    findByLiker(db: Database, liker: string, includeBanned?: boolean): Promise<LikeVO[]>;

    /** Counts the likes of a post */
    countByPost(db: Database, post: number, includeBanned?: boolean): Promise<number>;

    /** Checks whether a user likes a post */
    exists(db: Database, liker: string, post: number, includeBanned?: boolean): Promise<boolean>;

    /**
     * Makes a user like a post. date defaults to the current time.
     * @throws DuplicateError if the user already liked the post
     */
    insert(db: Database, vo: Omit<LikeVO, "date"> & { date?: Date }): Promise<void>;

    /**
     * Removes the like of a user on a post.
     * @returns whether the user liked the post
     */
    delete(db: Database, liker: string, post: number): Promise<boolean>;
}

/**
 * The DAO for the "likes" table: the instance to import and use.
 * Backed by PostgreSQL (see {@link PgLikeDAO}).
 */
export const LikeDAO: LikeDAO = new PgLikeDAO();
