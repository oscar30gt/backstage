import type { Database } from "../database.ts";
import { hideBanned, concertNotBanned, userNotBanned } from "./moderation.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "wanna_go" table.
 *
 * Concerts a user wants to go to.
 *
 * | Column  | Type        | Constraints                 |
 * | ------- | ----------- | --------------------------- |
 * | who     | text        | Primary, FK users(username) |
 * | concert | int8        | Primary, FK concerts(id)    |
 * | date    | timestamptz | Default CURRENT_TIMESTAMP   |
 */
export interface WannaGoVO {

    /** Username of the user who wants to go (PK, FK) */
    who: string;

    /** ID of the concert (PK, FK) */
    concert: number;

    /** When the user marked the concert */
    date: Date;
}


// ------- Data Access Object (DAO) class -----------------------------------------------


/** Columns of the "wanna_go" table */
const COLS = "who, concert, date";

/** Hides banned users and the concerts of posts by banned artists */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, userNotBanned("wanna_go.who"), concertNotBanned("wanna_go.concert"));

/**
 * Data Access Object (DAO) for the "wanna_go" table.
 * Utility class: every method is static and runs on the given connection.
 * Reads hide banned users and their content, unless includeBanned is true.
 */

export interface WannaGoDAO {
    findByUser(db: Database, who: string, includeBanned?: boolean): Promise<WannaGoVO[]>;
    findByConcert(db: Database, concert: number, includeBanned?: boolean): Promise<WannaGoVO[]>;
    exists(db: Database, who: string, concert: number, includeBanned?: boolean): Promise<boolean>;
    insert(db: Database, vo: Omit<WannaGoVO, "date"> & { date?: Date }): Promise<void>;
    delete(db: Database, who: string, concert: number): Promise<boolean>;
}

class PgWannaGoDAO implements WannaGoDAO {

    /** Lists the concerts a user wants to go to, most recent first */
    async findByUser(db: Database, who: string, includeBanned = false): Promise<WannaGoVO[]> {
        return db.query<WannaGoVO>(
            `SELECT ${COLS} FROM wanna_go WHERE who = $1 AND ${visible(includeBanned)} ORDER BY date DESC`,
            [who]
        );
    }

    /** Lists the users who want to go to a concert, most recent first */
    async findByConcert(db: Database, concert: number, includeBanned = false): Promise<WannaGoVO[]> {
        return db.query<WannaGoVO>(
            `SELECT ${COLS} FROM wanna_go WHERE concert = $1 AND ${visible(includeBanned)} ORDER BY date DESC`,
            [concert]
        );
    }

    /** Checks whether a user wants to go to a concert */
    async exists(db: Database, who: string, concert: number, includeBanned = false): Promise<boolean> {
        const row = await db.queryOne<{ exists: boolean }>(
            `SELECT EXISTS (SELECT 1 FROM wanna_go
                            WHERE who = $1 AND concert = $2 AND ${visible(includeBanned)}) AS exists`,
            [who, concert]
        );
        return row!.exists;
    }

    /** Marks a concert as wanted by a user. date defaults to the current time. */
    async insert(db: Database, vo: Omit<WannaGoVO, "date"> & { date?: Date }): Promise<void> {
        await db.exec(
            `INSERT INTO wanna_go (who, concert, date)
             VALUES ($1, $2, COALESCE($3::timestamptz, CURRENT_TIMESTAMP))`,
            [vo.who, vo.concert, vo.date ?? null]
        );
    }

    /**
     * Unmarks a concert as wanted by a user.
     * @returns whether it was marked
     */
    async delete(db: Database, who: string, concert: number): Promise<boolean> {
        return await db.exec(`DELETE FROM wanna_go WHERE who = $1 AND concert = $2`, [who, concert]) > 0;
    }
}

export const WannaGoDAO: WannaGoDAO = new PgWannaGoDAO();
