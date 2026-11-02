import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { NewUser, UserChanges, UserDAO, UserSearch, UserVO } from "../../users.ts";
import { hideBanned, userNotBanned } from "../../../utils/moderation.ts";


/** Columns of the "users" table */
const COLS = `username, name, profile_pic AS "profilePic", auth_id AS "authId",
              settings, artist_request_date AS "artistRequestDate",
              artist_request_status AS "artistRequestStatus",
              is_admin AS "isAdmin", banned`;

/** Hides banned users */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, userNotBanned("users.username"));

/** The ILIKE pattern that matches any text containing the given one, taken literally */
const contains = (text: string): string => `%${text.replace(/[\\%_]/g, "\\$&")}%`;

/** PostgreSQL implementation of {@link UserDAO}. */
export class PgUserDAO implements UserDAO {

    async findByUsername(db: Database, username: string, includeBanned = false): Promise<UserVO | null> {
        return db.queryOne<UserVO>(
            `SELECT ${COLS} FROM users WHERE username = $1 AND ${visible(includeBanned)}`,
            [username]
        );
    }

    async findByAuthId(db: Database, authId: string, includeBanned = false): Promise<UserVO | null> {
        return db.queryOne<UserVO>(
            `SELECT ${COLS} FROM users WHERE auth_id = $1 AND ${visible(includeBanned)}`,
            [authId]
        );
    }

    async search(db: Database, { query, limit, after }: UserSearch, includeBanned = false): Promise<UserVO[]> {
        return db.query<UserVO>(
            `SELECT ${COLS} FROM users
             WHERE ($1::text IS NULL OR username ILIKE $1 OR name ILIKE $1)
               AND ($2::text IS NULL OR username > $2)
               AND ${visible(includeBanned)}
             ORDER BY username LIMIT $3`,
            [query === null ? null : contains(query), after, limit]
        );
    }

    async findAll(db: Database, includeBanned = false): Promise<UserVO[]> {
        return db.query<UserVO>(
            `SELECT ${COLS} FROM users
             WHERE ${visible(includeBanned)}
             ORDER BY username`
        );
    }

    async findAdmins(db: Database): Promise<UserVO[]> {
        return db.query<UserVO>(`SELECT ${COLS} FROM users WHERE is_admin ORDER BY username`);
    }

    async findBanned(db: Database): Promise<UserVO[]> {
        return db.query<UserVO>(`SELECT ${COLS} FROM users WHERE banned ORDER BY username`);
    }

    async isAdmin(db: Database, username: string): Promise<boolean> {
        const row = await db.queryOne<{ exists: boolean }>(
            `SELECT EXISTS (SELECT 1 FROM users WHERE username = $1 AND is_admin) AS exists`,
            [username]
        );
        return row!.exists;
    }

    async isBanned(db: Database, username: string): Promise<boolean> {
        const row = await db.queryOne<{ exists: boolean }>(
            `SELECT EXISTS (SELECT 1 FROM users WHERE username = $1 AND banned) AS exists`,
            [username]
        );
        return row!.exists;
    }

    async insert(db: Database, vo: NewUser): Promise<void> {
        const created = await db.exec(
            `INSERT INTO users (username, name, profile_pic, auth_id, settings, artist_request_date,
                                artist_request_status, is_admin, banned)
             VALUES ($1, $2, $3, $4, COALESCE($5, '{}'::jsonb), $6, COALESCE($7, false),
                     COALESCE($8, false), COALESCE($9, false))
             ON CONFLICT DO NOTHING`,
            [
                vo.username, vo.name, vo.profilePic, vo.authId, vo.settings ?? null,
                vo.artistRequestDate ?? null, vo.artistRequestStatus ?? null,
                vo.isAdmin ?? null, vo.banned ?? null,
            ]
        );
        if (created === 0) throw new DuplicateError(`Couldn't create user "${vo.username}": the username or the authentication account is already registered`);
    }

    async updateByAuthId(db: Database, authId: string, changes: UserChanges): Promise<UserVO | null> {
        // A field can be set to null, so a flag after each value says whether it was given
        return db.queryOne<UserVO>(
            `UPDATE users SET name = CASE WHEN $3 THEN $2 ELSE name END,
                              profile_pic = CASE WHEN $5 THEN $4 ELSE profile_pic END,
                              settings = CASE WHEN $7 THEN $6 ELSE settings END,
                              artist_request_date = CASE WHEN $9 THEN $8 ELSE artist_request_date END
             WHERE auth_id = $1 RETURNING ${COLS}`,
            [
                authId,
                changes.name ?? null,
                changes.name !== undefined,
                changes.profilePic ?? null,
                changes.profilePic !== undefined,
                changes.settings ?? null,
                changes.settings !== undefined,
                changes.artistRequestDate ?? null,
                changes.artistRequestDate !== undefined,
            ]
        );
    }

    async setAdmin(db: Database, username: string, isAdmin: boolean): Promise<boolean> {
        return await db.exec(
            `UPDATE users SET is_admin = $2 WHERE username = $1`,
            [username, isAdmin]
        ) > 0;
    }

    async setBanned(db: Database, username: string, banned: boolean): Promise<boolean> {
        return await db.exec(
            `UPDATE users SET banned = $2 WHERE username = $1`,
            [username, banned]
        ) > 0;
    }

    async setArtistRequestStatus(db: Database, username: string, status: boolean): Promise<boolean> {
        return await db.exec(
            `UPDATE users SET artist_request_status = $2 WHERE username = $1`,
            [username, status]
        ) > 0;
    }

    async requestArtistByAuthId(db: Database, authId: string, date: Date): Promise<UserVO | null> {
        return db.queryOne<UserVO>(
            `UPDATE users
             SET artist_request_date = $2
             WHERE auth_id = $1 AND artist_request_date IS NULL AND NOT artist_request_status
             RETURNING ${COLS}`,
            [authId, date]
        );
    }

    async deleteByAuthId(db: Database, authId: string): Promise<boolean> {
        return await db.exec(`DELETE FROM users WHERE auth_id = $1`, [authId]) > 0;
    }
}
