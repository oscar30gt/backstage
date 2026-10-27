import type { Database } from "../lib/database.ts";
import { PgUserDAO } from "./impl/postgres/users.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "users" table.
 *
 * All app users, including artists. Login is handled by Supabase Auth, and
 * auth_id links each user to its Supabase Auth account.
 * Admins and banned users are in the "moderation" table.
 *
 * | Column      | Type | Constraints      |
 * | ----------- | ---- | ---------------- |
 * | username    | text | Primary          |
 * | name        | text |                  |
 * | profile_pic | text | Nullable         |
 * | auth_id     | uuid | Unique           |
 */
export type UserVO = {

    /** User's @ (PK). Immutable */
    username: string;

    /** User's full name */
    name: string;

    /** URL to the user's profile picture. The API only saves it: the picture is hosted elsewhere */
    profilePic: string | null;

    /** Supabase auth ID of the user */
    authId: string;
}


/**
 * The fields a user can change on their own profile. Missing ones stay as they are.
 * null empties the field, which the database rejects for those that are not nullable (name).
 */
export type UserChanges = {
    name?: string | null;
    profilePic?: string | null;
};


/** A search of users, one page at a time */
export type UserSearch = {

    /** Text that the username or the name must contain, ignoring case. Null to list everyone */
    query: string | null;

    /** Maximum number of users in the page */
    limit: number;

    /** Username after which the page starts, or null for the first page */
    after: string | null;
}


// ------- Data Access Object (DAO) ----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "users" table.
 * Reads hide banned users and their content, unless includeBanned is true.
 */
export interface UserDAO {

    /** Finds a user given its username, or null if there is none */
    findByUsername(db: Database, username: string, includeBanned?: boolean): Promise<UserVO | null>;

    /** Finds the user of a Supabase Auth account, or null if there is none */
    findByAuthId(db: Database, authId: string, includeBanned?: boolean): Promise<UserVO | null>;

    /** Lists the users whose username or name contains the query, ignoring case, one page at a time. */
    search(db: Database, search: UserSearch, includeBanned?: boolean): Promise<UserVO[]>;

    /**
     * Inserts a new user
     * @throws DuplicateError if a user with that username or authentication account exists
     */
    insert(db: Database, vo: UserVO): Promise<void>;

    /**
     * Updates only the given fields of the user of a Supabase Auth account, in a single query.
     * @returns the updated user, or null if the account has no user
     * @throws the NOT NULL violation of the database if a non-nullable field is set to null
     */
    updateByAuthId(db: Database, authId: string, changes: UserChanges): Promise<UserVO | null>;

    /**
     * Deletes the user of a Supabase Auth account, along with everything that references it.
     * @returns whether the account had a user
     */
    deleteByAuthId(db: Database, authId: string): Promise<boolean>;
}

/**
 * The DAO for the "users" table: the instance to import and use.
 * Backed by PostgreSQL (see {@link PgUserDAO}).
 */
export const UserDAO: UserDAO = new PgUserDAO();
