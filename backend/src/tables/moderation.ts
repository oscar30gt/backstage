import type { Database } from "../database.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "moderation" table.
 *
 * Moderation flags, set by admins only. Users without a row are normal users
 * (neither admin nor banned).
 *
 * | Column   | Type | Constraints                 |
 * | -------- | ---- | --------------------------- |
 * | username | text | Primary, FK users(username) |
 * | is_admin | bool | Default false               |
 * | banned   | bool | Default false               |
 */
export interface ModerationVO {

    /** Username of the moderated user (PK, FK) */
    username: string;

    /** Indicates if the user is an administrator */
    isAdmin: boolean;

    /** Indicates if the user has been banned by an administrator */
    banned: boolean;
}


// ------- Data Access Object (DAO) class -----------------------------------------------


/** Columns of the "moderation" table */
const COLS = `username, is_admin AS "isAdmin", banned`;

/**
 * Data Access Object (DAO) for the "moderation" table.
 * Utility class: every method is static and runs on the given connection.
 * Lists are sorted by username.
 */

export interface ModerationDAO {
    findByUsername(db: Database, username: string): Promise<ModerationVO | null>;
    findAll(db: Database): Promise<ModerationVO[]>;
    findAdmins(db: Database): Promise<ModerationVO[]>;
    findBanned(db: Database): Promise<ModerationVO[]>;
    isAdmin(db: Database, username: string): Promise<boolean>;
    isBanned(db: Database, username: string): Promise<boolean>;
    insert(db: Database, vo: ModerationVO): Promise<void>;
    update(db: Database, vo: ModerationVO): Promise<boolean>;
    setAdmin(db: Database, username: string, isAdmin: boolean): Promise<void>;
    setBanned(db: Database, username: string, banned: boolean): Promise<void>;
    delete(db: Database, username: string): Promise<boolean>;
}

class PgModerationDAO implements ModerationDAO {

    /** Finds the moderation flags of a user, or null if the user has none (normal user) */
    async findByUsername(db: Database, username: string): Promise<ModerationVO | null> {
        return db.queryOne<ModerationVO>(`SELECT ${COLS} FROM moderation WHERE username = $1`, [username]);
    }

    /** Lists all moderation rows */
    async findAll(db: Database): Promise<ModerationVO[]> {
        return db.query<ModerationVO>(`SELECT ${COLS} FROM moderation ORDER BY username`);
    }

    /** Lists the admins */
    async findAdmins(db: Database): Promise<ModerationVO[]> {
        return db.query<ModerationVO>(`SELECT ${COLS} FROM moderation WHERE is_admin ORDER BY username`);
    }

    /** Lists the banned users */
    async findBanned(db: Database): Promise<ModerationVO[]> {
        return db.query<ModerationVO>(`SELECT ${COLS} FROM moderation WHERE banned ORDER BY username`);
    }

    /** Checks whether a user is an admin */
    async isAdmin(db: Database, username: string): Promise<boolean> {
        const row = await db.queryOne<{ exists: boolean }>(
            `SELECT EXISTS (SELECT 1 FROM moderation WHERE username = $1 AND is_admin) AS exists`,
            [username]
        );
        return row!.exists;
    }

    /** Checks whether a user is banned */
    async isBanned(db: Database, username: string): Promise<boolean> {
        const row = await db.queryOne<{ exists: boolean }>(
            `SELECT EXISTS (SELECT 1 FROM moderation WHERE username = $1 AND banned) AS exists`,
            [username]
        );
        return row!.exists;
    }

    /** Inserts the moderation flags of a user. The user must already exist. Admins only. */
    async insert(db: Database, vo: ModerationVO): Promise<void> {
        await db.exec(
            `INSERT INTO moderation (username, is_admin, banned) VALUES ($1, $2, $3)`,
            [vo.username, vo.isAdmin, vo.banned]
        );
    }

    /**
     * Updates the moderation flags of a user, identified by its username. Admins only.
     * @returns whether the user had a moderation row
     */
    async update(db: Database, vo: ModerationVO): Promise<boolean> {
        const count = await db.exec(
            `UPDATE moderation SET is_admin = $2, banned = $3 WHERE username = $1`,
            [vo.username, vo.isAdmin, vo.banned]
        );
        return count > 0;
    }

    /** Makes a user admin or not, creating its moderation row if needed. Admins only. */
    async setAdmin(db: Database, username: string, isAdmin: boolean): Promise<void> {
        await db.exec(
            `INSERT INTO moderation (username, is_admin) VALUES ($1, $2)
             ON CONFLICT (username) DO UPDATE SET is_admin = EXCLUDED.is_admin`,
            [username, isAdmin]
        );
    }

    /** Bans or unbans a user, creating its moderation row if needed. Admins only. */
    async setBanned(db: Database, username: string, banned: boolean): Promise<void> {
        await db.exec(
            `INSERT INTO moderation (username, banned) VALUES ($1, $2)
             ON CONFLICT (username) DO UPDATE SET banned = EXCLUDED.banned`,
            [username, banned]
        );
    }

    /**
     * Deletes the moderation flags of a user, making it a normal user. Admins only.
     * @returns whether the user had a moderation row
     */
    async delete(db: Database, username: string): Promise<boolean> {
        return await db.exec(`DELETE FROM moderation WHERE username = $1`, [username]) > 0;
    }
}


// ------- Filters for banned users -----------------------------------------------------
// SQL conditions used by the other DAOs to hide banned users and their content.
// Columns must be qualified with their table name (e.g. "posts.owner"): an unqualified
// "username" would refer to moderation's own column inside the subquery.


/** The user in the given column is not banned */
export const userNotBanned = (column: string): string =>
    `NOT EXISTS (SELECT 1 FROM moderation m WHERE m.username = ${column} AND m.banned)`;

/** The owner of the post in the given column is not banned */
export const postNotBanned = (column: string): string =>
    `NOT EXISTS (SELECT 1 FROM posts p JOIN moderation m ON m.username = p.owner
                 WHERE p.id = ${column} AND m.banned)`;

/** The owner of the post of the concert in the given column is not banned */
export const concertNotBanned = (column: string): string =>
    `NOT EXISTS (SELECT 1 FROM concerts c JOIN posts p ON p.id = c.post JOIN moderation m ON m.username = p.owner
                 WHERE c.id = ${column} AND m.banned)`;

/** Neither the author of the comment in the given column nor the owner of its post is banned */
export const commentNotBanned = (column: string): string =>
    `NOT EXISTS (SELECT 1 FROM comments c JOIN posts p ON p.id = c.post
                 JOIN moderation m ON m.username IN (c.author, p.owner)
                 WHERE c.id = ${column} AND m.banned)`;

/**
 * Joins the given conditions with AND, or returns TRUE (no filter) if banned users are included.
 * Usage: `WHERE owner = $1 AND ${hideBanned(includeBanned, userNotBanned("posts.owner"))}`
 */
export const hideBanned = (includeBanned: boolean, ...conditions: string[]): string =>
    includeBanned ? "TRUE" : conditions.join(" AND ");

export const ModerationDAO: ModerationDAO = new PgModerationDAO();
