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
export interface LikeDAO {}

/**
 * The DAO for the "likes" table: the instance to import and use.
 * Backed by PostgreSQL (see `PgLikeDAO`).
 */
export const LikeDAO: LikeDAO = new PgLikeDAO();
