import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { BeenDAO, BeenVO } from "../../been.ts";
import { hideBanned, concertNotBanned, userNotBanned } from "../../../utils/moderation.ts";


/** Columns of the "been" table */
const COLS = "who, concert, rating";

/** Hides banned users and the concerts of posts by banned artists */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, userNotBanned("been.who"), concertNotBanned("been.concert"));

/** PostgreSQL implementation of {@link BeenDAO}. */
export class PgBeenDAO implements BeenDAO {

    async findByUser(db: Database, who: string, includeBanned = false): Promise<BeenVO[]> {
        return db.query<BeenVO>(
            `SELECT ${COLS} FROM been WHERE who = $1 AND ${visible(includeBanned)} ORDER BY concert`,
            [who]
        );
    }

    async findByConcert(db: Database, concert: number, includeBanned = false): Promise<BeenVO[]> {
        return db.query<BeenVO>(
            `SELECT ${COLS} FROM been WHERE concert = $1 AND ${visible(includeBanned)} ORDER BY who`,
            [concert]
        );
    }

    async insert(db: Database, vo: BeenVO): Promise<void> {
        const created = await db.exec(
            `INSERT INTO been (who, concert, rating) VALUES ($1, $2, $3)
             ON CONFLICT DO NOTHING`,
            [vo.who, vo.concert, vo.rating]
        );
        if (created === 0) throw new DuplicateError(`Couldn't mark concert ${vo.concert} as attended: "${vo.who}" already did`);
    }

    async updateRating(db: Database, who: string, concert: number, rating: number | null): Promise<boolean> {
        return await db.exec(
            `UPDATE been SET rating = $3 WHERE who = $1 AND concert = $2`,
            [who, concert, rating]
        ) > 0;
    }

    async delete(db: Database, who: string, concert: number): Promise<boolean> {
        return await db.exec(`DELETE FROM been WHERE who = $1 AND concert = $2`, [who, concert]) > 0;
    }
}
