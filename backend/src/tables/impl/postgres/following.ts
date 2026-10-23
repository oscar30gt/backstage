import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { FollowingDAO, FollowingVO } from "../../following.ts";
import { hideBanned, userNotBanned } from "../../../utils/moderation.ts";


/** Columns of the "following" table */
const COLS = "follower, followed, date";

/** Hides the follows where the follower or the followed artist is banned */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, userNotBanned("following.follower"), userNotBanned("following.followed"));

/** PostgreSQL implementation of {@link FollowingDAO}. */
export class PgFollowingDAO implements FollowingDAO {

    async findByFollower(db: Database, follower: string, includeBanned = false): Promise<FollowingVO[]> {
        return db.query<FollowingVO>(
            `SELECT ${COLS} FROM following WHERE follower = $1 AND ${visible(includeBanned)} ORDER BY date DESC`,
            [follower]
        );
    }

    async findByFollowed(db: Database, followed: string, includeBanned = false): Promise<FollowingVO[]> {
        return db.query<FollowingVO>(
            `SELECT ${COLS} FROM following WHERE followed = $1 AND ${visible(includeBanned)} ORDER BY date DESC`,
            [followed]
        );
    }

    async exists(db: Database, follower: string, followed: string, includeBanned = false): Promise<boolean> {
        const row = await db.queryOne<{ exists: boolean }>(
            `SELECT EXISTS (SELECT 1 FROM following
                            WHERE follower = $1 AND followed = $2 AND ${visible(includeBanned)}) AS exists`,
            [follower, followed]
        );
        return row!.exists;
    }

    async insert(db: Database, vo: Omit<FollowingVO, "date"> & { date?: Date }): Promise<void> {
        const created = await db.exec(
            `INSERT INTO following (follower, followed, date)
             VALUES ($1, $2, COALESCE($3::timestamptz, CURRENT_TIMESTAMP))
             ON CONFLICT DO NOTHING`,
            [vo.follower, vo.followed, vo.date ?? null]
        );
        if (created === 0) throw new DuplicateError(`Couldn't create follow: "${vo.follower}" already follows "${vo.followed}"`);
    }

    async delete(db: Database, follower: string, followed: string): Promise<boolean> {
        return await db.exec(
            `DELETE FROM following WHERE follower = $1 AND followed = $2`,
            [follower, followed]
        ) > 0;
    }
}
