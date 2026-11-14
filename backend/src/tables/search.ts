import type { Database } from "../lib/database.ts";
import { PgSearchDAO } from "./impl/postgres/search.ts";
import type { Coordinates } from "./concerts.ts";


// -------- Search ---------------------------------------------------------------------


/**
 * A result of a search: what it is and its key, the username of a user or an artist (users are told apart
 * from artists), or the id of a post or a date (concert). Its row is read by the DAO of its table.
 */
export type SearchHit =
    | { type: "user" | "artist"; key: string }
    | { type: "post" | "date"; key: number };

/** A search of users, artists, posts and dates, one page at a time */
export type Search = {

    /** Text the usernames and names of the users, and the titles of the posts (or the names of their artists), contain */
    query: string;

    /** Where dates are looked for: those at venues at most `maxDistance` meters away from `center`. Null for no dates */
    near: { center: Coordinates; maxDistance: number } | null;

    /** Username of the viewer (the user making the request), whose follows, likes and wanna gos rank first. Null if anonymous */
    viewer: string | null;

    /** Maximum number of results in the page */
    limit: number;

    /** Number of results before the page, shown in the previous ones */
    offset: number;
}

/** A page of results of a search */
export type SearchPage = {

    /** The results of the page, the most relevant first */
    hits: SearchHit[];

    /** Number of results, on every page */
    total: number;
}


// ------- Data Access Object (DAO) ----------------------------------------------------


/**
 * Data Access Object (DAO) of the search, which reads the "users", "artists", "posts" and "concerts" tables
 * together to rank their rows in a single list. Banned users and their content are hidden.
 */
export interface SearchDAO {

    // ---- Reads ----

    /**
     * Ranks the users, artists, posts and upcoming dates that match the search, the most relevant first:
     * how well the text matches, whether the viewer follows the artist, likes the post or wants to go to
     * the date, how popular they are, and how close the dates are.
     * @returns the results of the page, and how many there are on every page
     */
    rank(db: Database, search: Search): Promise<SearchPage>;
}

/**
 * The DAO of the search: the instance to import and use.
 * Backed by PostgreSQL (see `PgSearchDAO`).
 */
export const SearchDAO: SearchDAO = new PgSearchDAO();
