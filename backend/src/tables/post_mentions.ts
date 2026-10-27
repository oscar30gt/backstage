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
 * Reads hide banned users and their content, unless includeBanned is true.
 */
export interface PostMentionDAO {

    /** Lists the artists mentioned in a post, sorted by username */
    findByPost(db: Database, post: number, includeBanned?: boolean): Promise<PostMentionVO[]>;

    /** Lists the posts that mention an artist, newest first */
    findByMentioned(db: Database, mentioned: string, includeBanned?: boolean): Promise<PostMentionVO[]>;

    /**
     * Mentions an artist in a post
     * @throws DuplicateError if the post already mentions the artist
     */
    insert(db: Database, vo: PostMentionVO): Promise<void>;

    /**
     * Removes the mention of an artist from a post.
     * @returns whether the artist was mentioned
     */
    delete(db: Database, post: number, mentioned: string): Promise<boolean>;
}

/**
 * The DAO for the "post_mentions" table: the instance to import and use.
 * Backed by PostgreSQL (see {@link PgPostMentionDAO}).
 */
export const PostMentionDAO: PostMentionDAO = new PgPostMentionDAO();
