import type { Database } from "../database.ts";
import { hideBanned, userNotBanned } from "./moderation.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "following" table.
 *
 * Users following artists (N:M between users and artists).
 * An artist cannot follow themselves.
 *
 * | Column   | Type        | Constraints                   |
 * | -------- | ----------- | ----------------------------- |
 * | follower | text        | Primary, FK users(username)   |
 * | followed | text        | Primary, FK artists(username) |
 * | date     | timestamptz | Default CURRENT_TIMESTAMP     |
 */
export interface FollowingVO {

    /** Username of the user who follows (PK, FK) */
    follower: string;

    /** Username of the followed artist (PK, FK) */
    followed: string;

    /** When the user started following the artist */
    date: Date;
}


// ------- Data Access Object (DAO) class -----------------------------------------------


/** Columns of the "following" table */
const COLS = "follower, followed, date";

/** Hides the follows where the follower or the followed artist is banned */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, userNotBanned("following.follower"), userNotBanned("following.followed"));

/**
 * Data Access Object (DAO) for the "following" table.
 * Utility class: every method is static and runs on the given connection.
 * Reads hide banned users and their content, unless includeBanned is true.
 */

export interface FollowingDAO {
    findByFollower(db: Database, follower: string, includeBanned?: boolean): Promise<FollowingVO[]>;
    findByFollowed(db: Database, followed: string, includeBanned?: boolean): Promise<FollowingVO[]>;
    exists(db: Database, follower: string, followed: string, includeBanned?: boolean): Promise<boolean>;
    insert(db: Database, vo: Omit<FollowingVO, "date"> & { date?: Date }): Promise<void>;
    delete(db: Database, follower: string, followed: string): Promise<boolean>;
}

class PgFollowingDAO implements FollowingDAO {

    /** Lists the artists a user follows, most recent first */
    async findByFollower(db: Database, follower: string, includeBanned = false): Promise<FollowingVO[]> {
        return db.query<FollowingVO>(
            `SELECT ${COLS} FROM following WHERE follower = $1 AND ${visible(includeBanned)} ORDER BY date DESC`,
            [follower]
        );
    }

    /** Lists the followers of an artist, most recent first */
    async findByFollowed(db: Database, followed: string, includeBanned = false): Promise<FollowingVO[]> {
        return db.query<FollowingVO>(
            `SELECT ${COLS} FROM following WHERE followed = $1 AND ${visible(includeBanned)} ORDER BY date DESC`,
            [followed]
        );
    }

    /** Checks whether a user follows an artist */
    async exists(db: Database, follower: string, followed: string, includeBanned = false): Promise<boolean> {
        const row = await db.queryOne<{ exists: boolean }>(
            `SELECT EXISTS (SELECT 1 FROM following
                            WHERE follower = $1 AND followed = $2 AND ${visible(includeBanned)}) AS exists`,
            [follower, followed]
        );
        return row!.exists;
    }

    /** Makes a user follow an artist. date defaults to the current time. */
    async insert(db: Database, vo: Omit<FollowingVO, "date"> & { date?: Date }): Promise<void> {
        await db.exec(
            `INSERT INTO following (follower, followed, date)
             VALUES ($1, $2, COALESCE($3::timestamptz, CURRENT_TIMESTAMP))`,
            [vo.follower, vo.followed, vo.date ?? null]
        );
    }

    /**
     * Makes a user stop following an artist.
     * @returns whether the user was following the artist
     */
    async delete(db: Database, follower: string, followed: string): Promise<boolean> {
        return await db.exec(
            `DELETE FROM following WHERE follower = $1 AND followed = $2`,
            [follower, followed]
        ) > 0;
    }
}

export const FollowingDAO: FollowingDAO = new PgFollowingDAO();
