import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { ModerationDAO, ModerationVO } from "../../moderation.ts";


/** Columns of the "moderation" table */
const COLS = `username, is_admin AS "isAdmin", banned`;

/** PostgreSQL implementation of {@link ModerationDAO}. */
export class PgModerationDAO implements ModerationDAO {

    async findByUsername(db: Database, username: string): Promise<ModerationVO | null> {
        return db.queryOne<ModerationVO>(`SELECT ${COLS} FROM moderation WHERE username = $1`, [username]);
    }

    async findAll(db: Database): Promise<ModerationVO[]> {
        return db.query<ModerationVO>(`SELECT ${COLS} FROM moderation ORDER BY username`);
    }

    async findAdmins(db: Database): Promise<ModerationVO[]> {
        return db.query<ModerationVO>(`SELECT ${COLS} FROM moderation WHERE is_admin ORDER BY username`);
    }

    async findBanned(db: Database): Promise<ModerationVO[]> {
        return db.query<ModerationVO>(`SELECT ${COLS} FROM moderation WHERE banned ORDER BY username`);
    }

    async isAdmin(db: Database, username: string): Promise<boolean> {
        const row = await db.queryOne<{ exists: boolean }>(
            `SELECT EXISTS (SELECT 1 FROM moderation WHERE username = $1 AND is_admin) AS exists`,
            [username]
        );
        return row!.exists;
    }

    async isBanned(db: Database, username: string): Promise<boolean> {
        const row = await db.queryOne<{ exists: boolean }>(
            `SELECT EXISTS (SELECT 1 FROM moderation WHERE username = $1 AND banned) AS exists`,
            [username]
        );
        return row!.exists;
    }

    async insert(db: Database, vo: ModerationVO): Promise<void> {
        const created = await db.exec(
            `INSERT INTO moderation (username, is_admin, banned) VALUES ($1, $2, $3)
             ON CONFLICT DO NOTHING`,
            [vo.username, vo.isAdmin, vo.banned]
        );
        if (created === 0) throw new DuplicateError(`Couldn't create moderation flags of "${vo.username}": the user already has them`);
    }

    async update(db: Database, vo: ModerationVO): Promise<boolean> {
        const count = await db.exec(
            `UPDATE moderation SET is_admin = $2, banned = $3 WHERE username = $1`,
            [vo.username, vo.isAdmin, vo.banned]
        );
        return count > 0;
    }

    async setAdmin(db: Database, username: string, isAdmin: boolean): Promise<void> {
        await db.exec(
            `INSERT INTO moderation (username, is_admin) VALUES ($1, $2)
             ON CONFLICT (username) DO UPDATE SET is_admin = EXCLUDED.is_admin`,
            [username, isAdmin]
        );
    }

    async setBanned(db: Database, username: string, banned: boolean): Promise<void> {
        await db.exec(
            `INSERT INTO moderation (username, banned) VALUES ($1, $2)
             ON CONFLICT (username) DO UPDATE SET banned = EXCLUDED.banned`,
            [username, banned]
        );
    }

    async delete(db: Database, username: string): Promise<boolean> {
        return await db.exec(`DELETE FROM moderation WHERE username = $1`, [username]) > 0;
    }
}
