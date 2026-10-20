import type { Database } from "../database.ts";
import { hideBanned, concertNotBanned, userNotBanned } from "./moderation.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "been" table.
 *
 * Concerts a user has been to, with an optional 0-5 rating.
 *
 * | Column  | Type     | Constraints                 |
 * | ------- | -------- | --------------------------- |
 * | who     | text     | Primary, FK users(username) |
 * | concert | int8     | Primary, FK concerts(id)    |
 * | rating  | smallint | Nullable, between 0 and 5   |
 */
export interface BeenVO {

    /** Username of the user who went to the concert (PK, FK) */
    who: string;

    /** ID of the concert (PK, FK) */
    concert: number;

    /** User's rating of the concert, from 0 to 5 */
    rating: number | null;
}


// ------- Data Access Object (DAO) class -----------------------------------------------


/** Columns of the "been" table */
const COLS = "who, concert, rating";

/** Hides banned users and the concerts of posts by banned artists */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, userNotBanned("been.who"), concertNotBanned("been.concert"));

/**
 * Data Access Object (DAO) for the "been" table.
 * Utility class: every method is static and runs on the given connection.
 * Reads hide banned users and their content, unless includeBanned is true.
 */

export interface BeenDAO {
    findByUser(db: Database, who: string, includeBanned?: boolean): Promise<BeenVO[]>;
    findByConcert(db: Database, concert: number, includeBanned?: boolean): Promise<BeenVO[]>;
    insert(db: Database, vo: BeenVO): Promise<void>;
    updateRating(db: Database, who: string, concert: number, rating: number | null): Promise<boolean>;
    delete(db: Database, who: string, concert: number): Promise<boolean>;
}

class PgBeenDAO implements BeenDAO {

    /** Lists the concerts a user has been to, sorted by concert id */
    async findByUser(db: Database, who: string, includeBanned = false): Promise<BeenVO[]> {
        return db.query<BeenVO>(
            `SELECT ${COLS} FROM been WHERE who = $1 AND ${visible(includeBanned)} ORDER BY concert`,
            [who]
        );
    }

    /** Lists the users who have been to a concert, sorted by username */
    async findByConcert(db: Database, concert: number, includeBanned = false): Promise<BeenVO[]> {
        return db.query<BeenVO>(
            `SELECT ${COLS} FROM been WHERE concert = $1 AND ${visible(includeBanned)} ORDER BY who`,
            [concert]
        );
    }

    /** Marks a concert as attended by a user */
    async insert(db: Database, vo: BeenVO): Promise<void> {
        await db.exec(
            `INSERT INTO been (who, concert, rating) VALUES ($1, $2, $3)`,
            [vo.who, vo.concert, vo.rating]
        );
    }

    /**
     * Changes the rating a user gave to a concert.
     * @param rating from 0 to 5, or null to remove it
     * @returns whether the user has been to the concert
     */
    async updateRating(db: Database, who: string, concert: number, rating: number | null): Promise<boolean> {
        return await db.exec(
            `UPDATE been SET rating = $3 WHERE who = $1 AND concert = $2`,
            [who, concert, rating]
        ) > 0;
    }

    /**
     * Unmarks a concert as attended by a user.
     * @returns whether it was marked
     */
    async delete(db: Database, who: string, concert: number): Promise<boolean> {
        return await db.exec(`DELETE FROM been WHERE who = $1 AND concert = $2`, [who, concert]) > 0;
    }
}

export const BeenDAO: BeenDAO = new PgBeenDAO();
