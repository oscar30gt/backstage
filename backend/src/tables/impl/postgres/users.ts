import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { FoundUserVO, NewUser, UserChanges, UserDAO, UserFilter, UserSearch, UserVO, ViewedUserVO } from "../../users.ts";
import { hideBanned } from "../../../utils/moderation.ts";
import { contains } from "../../../utils/sql.ts";


/** Columns of the "users" table */
const COLS = `username, name, avatar_url AS "avatarUrl", auth_id AS "authId",
              settings, artist_request_date AS "artistRequestDate",
              artist_request_pending AS "artistRequestPending",
              is_admin AS "isAdmin", is_banned AS "isBanned"`;

/** Hides banned users */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, "NOT users.is_banned");

/** The users a filter matches, using the placeholders $1 to $7 (see `filterParams`) */
const matches = (includeBanned: boolean): string =>
    `($1::text IS NULL OR users.username ILIKE $1 OR users.name ILIKE $1)
     AND ($2::boolean IS NULL OR users.is_banned = $2)
     AND ($3::text IS NULL OR EXISTS (SELECT 1 FROM following f WHERE f.follower = users.username AND f.artist = $3))
     AND ($4::bigint IS NULL OR EXISTS (SELECT 1 FROM likes l WHERE l.username = users.username AND l.post = $4))
     AND ($5::text IS NULL OR EXISTS (SELECT 1 FROM following f WHERE f.artist = users.username AND f.follower = $5))
     AND ($6::text IS NULL OR EXISTS (SELECT 1 FROM blocked b WHERE b.blocked = users.username AND b.username = $6))
     AND ($7::boolean IS NULL OR users.artist_request_pending = $7)
     AND ${visible(includeBanned)}`;

/** When the relation of the filter started (see `FoundUserVO`), using the placeholders $3 to $7 of `matches` */
const RELATION_DATE = `COALESCE(
    (SELECT f.creation_date FROM following f WHERE f.follower = users.username AND f.artist = $3),
    (SELECT l.creation_date FROM likes l WHERE l.username = users.username AND l.post = $4),
    (SELECT f.creation_date FROM following f WHERE f.artist = users.username AND f.follower = $5),
    (SELECT b.creation_date FROM blocked b WHERE b.blocked = users.username AND b.username = $6),
    CASE WHEN $7 THEN users.artist_request_date END
) AS "relationDate"`;

/** Whether the user blocks the viewer (see `ViewedUserVO`), the username in the given placeholder */
const blocksViewer = (viewer: number): string =>
    `($${viewer}::text IS NOT NULL AND EXISTS (SELECT 1 FROM blocked b WHERE b.username = users.username AND b.blocked = $${viewer}))
     AS "blocksViewer"`;

/** The values of the placeholders $1 to $7 of `matches` */
const filterParams = ({ query, isBanned, follows, likes, followedBy, blockedBy, pendingRequest }: UserFilter): unknown[] =>
    [query === null ? null : contains(query), isBanned ?? null, follows ?? null, likes ?? null, followedBy ?? null, blockedBy ?? null,
     pendingRequest ?? null];

/** PostgreSQL implementation of `UserDAO`. */
export class PgUserDAO implements UserDAO {

    // ---- Reads ----

    async findByUsername(db: Database, username: string, includeBanned = false, viewer: string | null = null): Promise<ViewedUserVO | null> {
        return db.queryOne<ViewedUserVO>(
            `SELECT ${COLS}, ${blocksViewer(2)} FROM users WHERE username = $1 AND ${visible(includeBanned)}`,
            [username, viewer]
        );
    }

    async findByAuthId(db: Database, authId: string, includeBanned = false): Promise<UserVO | null> {
        return db.queryOne<UserVO>(
            `SELECT ${COLS} FROM users WHERE auth_id = $1 AND ${visible(includeBanned)}`,
            [authId]
        );
    }

    async findAllByUsername(db: Database, usernames: string[], viewer: string | null = null): Promise<ViewedUserVO[]> {
        if (usernames.length === 0) return [];
        return db.query<ViewedUserVO>(
            `SELECT ${COLS}, ${blocksViewer(2)} FROM users WHERE username = ANY($1::text[]) AND ${visible(false)}`,
            [usernames, viewer]
        );
    }

    async search(db: Database, search: UserSearch, includeBanned = false): Promise<FoundUserVO[]> {
        return db.query<FoundUserVO>(
            `SELECT ${COLS}, ${RELATION_DATE}, ${blocksViewer(10)} FROM users
             WHERE ${matches(includeBanned)} AND ($8::text IS NULL OR username > $8)
             ORDER BY username LIMIT $9`,
            [...filterParams(search), search.after, search.limit, search.viewer ?? null]
        );
    }

    async count(db: Database, filter: UserFilter, includeBanned = false): Promise<number> {
        const row = await db.queryOne<{ count: number }>(
            `SELECT count(*) FROM users WHERE ${matches(includeBanned)}`,
            filterParams(filter)
        );
        return row!.count;
    }

    // ---- Writes ----

    async insert(db: Database, vo: NewUser): Promise<void> {
        const created = await db.exec(
            `INSERT INTO users (username, name, avatar_url, auth_id, settings, artist_request_date,
                                artist_request_pending, is_admin, is_banned)
             VALUES ($1, $2, $3, $4, COALESCE($5, '{}'::jsonb), $6, COALESCE($7, false),
                     COALESCE($8, false), COALESCE($9, false))
             ON CONFLICT DO NOTHING`,
            [
                vo.username, vo.name, vo.avatarUrl, vo.authId, vo.settings ?? null,
                vo.artistRequestDate ?? null, vo.artistRequestPending ?? null,
                vo.isAdmin ?? null, vo.isBanned ?? null,
            ]
        );
        if (created === 0) throw new DuplicateError(`Couldn't create user "${vo.username}": the username or the authentication account is already registered`);
    }

    async updateByAuthId(db: Database, authId: string, changes: UserChanges): Promise<UserVO | null> {
        // A field can be set to null, so a flag after each value says whether it was given.
        // settings are merged with ||: the first level keys given replace the stored ones
        return db.queryOne<UserVO>(
            `UPDATE users SET name = CASE WHEN $3 THEN $2 ELSE name END,
                              avatar_url = CASE WHEN $5 THEN $4 ELSE avatar_url END,
                              settings = CASE WHEN $7 THEN settings || $6::jsonb ELSE settings END
             WHERE auth_id = $1 RETURNING ${COLS}`,
            [
                authId,
                changes.name ?? null,
                changes.name !== undefined,
                changes.avatarUrl ?? null,
                changes.avatarUrl !== undefined,
                changes.settings ?? null,
                changes.settings !== undefined,
            ]
        );
    }

    async deleteByAuthId(db: Database, authId: string): Promise<boolean> {
        return await db.exec(`DELETE FROM users WHERE auth_id = $1`, [authId]) > 0;
    }

    // ---- Moderation ----

    async setAdmin(db: Database, username: string, isAdmin: boolean): Promise<boolean> {
        return await db.exec(`UPDATE users SET is_admin = $2 WHERE username = $1`, [username, isAdmin]) > 0;
    }

    async setBanned(db: Database, username: string, isBanned: boolean): Promise<boolean> {
        return await db.exec(`UPDATE users SET is_banned = $2 WHERE username = $1`, [username, isBanned]) > 0;
    }

    // ---- Artist request ----

    async setArtistRequest(db: Database, username: string, date: Date | null, pending: boolean): Promise<boolean> {
        return await db.exec(
            `UPDATE users SET artist_request_date = $2, artist_request_pending = $3 WHERE username = $1`,
            [username, date, pending]
        ) > 0;
    }
}
