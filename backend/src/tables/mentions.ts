import type { Database } from "../lib/database.ts";
import { PgMentionDAO } from "./impl/postgres/mentions.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "mentions" table.
 *
 * Artists mentioned in posts (N:M between posts and artists).
 *
 * | Column | Type | Constraints                   |
 * | ------ | ---- | ----------------------------- |
 * | post   | int8 | Primary, FK posts(id)         |
 * | artist | text | Primary, FK artists(username) |
 */
export type MentionVO = {

    /** ID of the post with the mention (PK, FK) */
    post: number;

    /** Username of the mentioned artist (PK, FK) */
    artist: string;
}


// ------- Data Access Object (DAO) ----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "mentions" table.
 * The mentions of a post are read through `PostDAO` (`PostDetails.mentions`).
 */
export interface MentionDAO {

    // ---- Writes ----

    /**
     * Mentions the artists in a post, in a single query. Usernames that are not of a visible
     * artist (not banned, and not blocking the owner of the post) are skipped, and so are repeated ones.
     * @returns the usernames of the artists mentioned, sorted
     */
    insertAll(db: Database, post: number, artists: string[]): Promise<string[]>;
}

/**
 * The DAO for the "mentions" table: the instance to import and use.
 * Backed by PostgreSQL (see `PgMentionDAO`).
 */
export const MentionDAO: MentionDAO = new PgMentionDAO();
