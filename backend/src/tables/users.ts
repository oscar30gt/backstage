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

    /** User's @ (PK) */
    username: string;

    /** User's full name */
    name: string;

    /** URL to the user's profile picture */
    profilePic: string | null;

    /** Supabase auth ID of the user */
    authId: string;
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

    /** Lists all users, sorted by username */
    findAll(db: Database, includeBanned?: boolean): Promise<UserVO[]>;

    /**
     * Inserts a new user
     * @throws DuplicateError if a user with that username or authentication account exists
     */
    insert(db: Database, vo: UserVO): Promise<void>;

    /**
     * Updates a user, identified by its username.
     * @returns whether the user exists
     */
    update(db: Database, vo: UserVO): Promise<boolean>;

    /**
     * Deletes a user given its username.
     * @returns whether the user existed
     */
    delete(db: Database, username: string): Promise<boolean>;
}

/**
 * The DAO for the "users" table: the instance to import and use.
 * Backed by PostgreSQL (see {@link PgUserDAO}).
 */
export const UserDAO: UserDAO = new PgUserDAO();
