import type { Database } from "../lib/database.ts";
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
 * The mentions of a post are read through `PostDAO` (`PostDetails.mentions`).
 */
export interface PostMentionDAO {

    // ---- Writes ----

    /**
     * Mentions the artists in a post, in a single query. Usernames that are not of a visible
     * artist (not banned) are skipped, and so are repeated ones.
     * @returns the usernames of the artists mentioned, sorted
     */
    insertAll(db: Database, post: number, mentioned: string[]): Promise<string[]>;
}

/**
 * The DAO for the "post_mentions" table: the instance to import and use.
 * Backed by PostgreSQL (see `PgPostMentionDAO`).
 */
export const PostMentionDAO: PostMentionDAO = new PgPostMentionDAO();
