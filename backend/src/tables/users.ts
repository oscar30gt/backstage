import type { Database } from "../database.ts";
import { hideBanned, userNotBanned } from "./moderation.ts";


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
export interface UserVO {

    /** User's @ (PK) */
    username: string;

    /** User's full name */
    name: string;

    /** URL to the user's profile picture */
    profilePic: string | null;

    /** Supabase auth ID of the user */
    authId: string;
}


// ------- Data Access Object (DAO) class -----------------------------------------------


/** Columns of the "users" table */
const COLS = `username, name, profile_pic AS "profilePic", auth_id AS "authId"`;

/** Hides banned users */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, userNotBanned("users.username"));

/**
 * Data Access Object (DAO) for the "users" table.
 * Utility class: every method is static and runs on the given connection.
 * Reads hide banned users and their content, unless includeBanned is true.
 */
export class UserDAO {

    private constructor() { }

    /** Finds a user given its username, or null if there is none */
    static async findByUsername(db: Database, username: string, includeBanned = false): Promise<UserVO | null> {
        return db.queryOne<UserVO>(
            `SELECT ${COLS} FROM users WHERE username = $1 AND ${visible(includeBanned)}`,
            [username]
        );
    }

    /** Lists all users, sorted by username */
    static async findAll(db: Database, includeBanned = false): Promise<UserVO[]> {
        return db.query<UserVO>(`SELECT ${COLS} FROM users WHERE ${visible(includeBanned)} ORDER BY username`);
    }

    /** Inserts a new user */
    static async insert(db: Database, vo: UserVO): Promise<void> {
        await db.exec(
            `INSERT INTO users (username, name, profile_pic, auth_id) VALUES ($1, $2, $3, $4)`,
            [vo.username, vo.name, vo.profilePic, vo.authId]
        );
    }

    /**
     * Updates a user, identified by its username.
     * @returns whether the user exists
     */
    static async update(db: Database, vo: UserVO): Promise<boolean> {
        const count = await db.exec(
            `UPDATE users SET name = $2, profile_pic = $3, auth_id = $4 WHERE username = $1`,
            [vo.username, vo.name, vo.profilePic, vo.authId]
        );
        return count > 0;
    }

    /**
     * Deletes a user given its username.
     * @returns whether the user existed
     */
    static async delete(db: Database, username: string): Promise<boolean> {
        return await db.exec(`DELETE FROM users WHERE username = $1`, [username]) > 0;
    }
}
