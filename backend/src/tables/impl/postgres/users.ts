import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { UserChanges, UserDAO, UserSearch, UserVO } from "../../users.ts";
import { hideBanned, userNotBanned } from "../../../utils/moderation.ts";


/** Columns of the "users" table */
const COLS = `username, name, profile_pic AS "profilePic", auth_id AS "authId"`;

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

    async insert(db: Database, vo: UserVO): Promise<void> {
        const created = await db.exec(
            `INSERT INTO users (username, name, profile_pic, auth_id) VALUES ($1, $2, $3, $4)
             ON CONFLICT DO NOTHING`,
            [vo.username, vo.name, vo.profilePic, vo.authId]
        );
        if (created === 0) throw new DuplicateError(`Couldn't create user "${vo.username}": the username or the authentication account is already registered`);
    }

    async updateByAuthId(db: Database, authId: string, changes: UserChanges): Promise<UserVO | null> {
        // A field can be set to null, so a flag after each value says whether it was given
        return db.queryOne<UserVO>(
            `UPDATE users SET name = CASE WHEN $3 THEN $2 ELSE name END,
                              profile_pic = CASE WHEN $5 THEN $4 ELSE profile_pic END
             WHERE auth_id = $1 RETURNING ${COLS}`,
            [authId, changes.name ?? null, changes.name !== undefined, changes.profilePic ?? null, changes.profilePic !== undefined]
        );
    }

    async deleteByAuthId(db: Database, authId: string): Promise<boolean> {
        return await db.exec(`DELETE FROM users WHERE auth_id = $1`, [authId]) > 0;
    }
}
