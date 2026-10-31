import { PgPostMentionDAO } from "./impl/postgres/post_mentions.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "post_mentions" table.
 *
 * Artists mentioned in posts (N:M between posts and artists).
 *
 * | Column    | Type | Constraints                   |
 * | --------- | ---- | ----------------------------- |
 * | post      | int8 | Primary, FK posts(id)         |
 * | mentioned | text | Primary, FK artists(username) |
 */
export type PostMentionVO = {

    /** ID of the post with the mention (PK, FK) */
    post: number;

    /** Username of the mentioned artist (PK, FK) */
    mentioned: string;
}


// ------- Data Access Object (DAO) ----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "post_mentions" table.
 * Reads hide banned users and their content, unless includeBanned is true.
 */
export interface PostMentionDAO {}

/**
 * The DAO for the "post_mentions" table: the instance to import and use.
 * Backed by PostgreSQL (see `PgPostMentionDAO`).
 */
export const PostMentionDAO: PostMentionDAO = new PgPostMentionDAO();
