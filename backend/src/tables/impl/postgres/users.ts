import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { UserDAO, UserVO } from "../../users.ts";
import { hideBanned, userNotBanned } from "../../../utils/moderation.ts";


/** Columns of the "users" table */
const COLS = `username, name, profile_pic AS "profilePic", auth_id AS "authId"`;

/** Hides banned users */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, userNotBanned("users.username"));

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

    async findAll(db: Database, includeBanned = false): Promise<UserVO[]> {
        return db.query<UserVO>(`SELECT ${COLS} FROM users WHERE ${visible(includeBanned)} ORDER BY username`);
    }

    async insert(db: Database, vo: UserVO): Promise<void> {
        const created = await db.exec(
            `INSERT INTO users (username, name, profile_pic, auth_id) VALUES ($1, $2, $3, $4)
             ON CONFLICT DO NOTHING`,
            [vo.username, vo.name, vo.profilePic, vo.authId]
        );
        if (created === 0) throw new DuplicateError(`Couldn't create user "${vo.username}": the username or the authentication account is already registered`);
    }

    async update(db: Database, vo: UserVO): Promise<boolean> {
        const count = await db.exec(
            `UPDATE users SET name = $2, profile_pic = $3, auth_id = $4 WHERE username = $1`,
            [vo.username, vo.name, vo.profilePic, vo.authId]
        );
        return count > 0;
    }

    async delete(db: Database, username: string): Promise<boolean> {
        return await db.exec(`DELETE FROM users WHERE username = $1`, [username]) > 0;
    }
}
