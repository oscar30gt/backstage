import type { Database } from "../../../lib/database.ts";
import { DuplicateError } from "../../../lib/daoError.ts";
import type { ArtistChanges, ArtistDAO, ArtistDetails, ArtistFilter, ArtistSearch, ArtistVO } from "../../artists.ts";
import { hideBanned, notBlockedBy, userNotBanned } from "../../../utils/moderation.ts";
import { contains } from "../../../utils/sql.ts";


/** Columns of the "artists" table. The genres are read as text[]: pg does not parse a genre[] */
const COLS = "artists.username, artists.biography, artists.genres::text[] AS genres, artists.city";

/** Columns of the "artists" table, plus the number of its followers that are not banned */
const DETAILS = `${COLS},
    (SELECT count(*) FROM following f WHERE f.artist = artists.username AND ${userNotBanned("f.follower")}) AS followers`;

/** Hides banned artists */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, userNotBanned("artists.username"));

/** The artists a filter matches, using the placeholders $1 to $3 (see `filterParams`). Needs "users" joined */
const matches = (includeBanned: boolean): string =>
    `($1::text IS NULL OR users.username ILIKE $1 OR users.name ILIKE $1)
     AND ($2::text[] IS NULL OR artists.genres::text[] && $2)
     AND ($3::boolean IS NULL OR users.is_banned = $3)
     AND ${hideBanned(includeBanned, "NOT users.is_banned")}`;

/** The values of the placeholders $1 to $3 of `matches` */
const filterParams = ({ query, genres, isBanned }: ArtistFilter): unknown[] =>
    [query === null ? null : contains(query), genres, isBanned ?? null];

/** PostgreSQL implementation of `ArtistDAO`. */
export class PgArtistDAO implements ArtistDAO {

    // ---- Reads ----

    async findByUsername(db: Database, username: string, includeBanned = false, viewer: string | null = null): Promise<ArtistDetails | null> {
        return db.queryOne<ArtistDetails>(
            `SELECT ${DETAILS} FROM artists
             WHERE username = $1 AND ${visible(includeBanned)} AND ${notBlockedBy("artists.username", 2)}`,
            [username, viewer]
        );
    }

    async exists(db: Database, username: string): Promise<boolean> {
        const row = await db.queryOne<{ exists: boolean }>(
            "SELECT EXISTS (SELECT 1 FROM artists WHERE username = $1) AS exists",
            [username]
        );
        return row!.exists;
    }

    async search(db: Database, search: ArtistSearch, includeBanned = false, viewer: string | null = null): Promise<ArtistDetails[]> {
        return db.query<ArtistDetails>(
            `SELECT ${DETAILS} FROM artists JOIN users ON users.username = artists.username
             WHERE ${matches(includeBanned)} AND ${notBlockedBy("artists.username", 6)}
               AND ($4::text IS NULL OR artists.username > $4)
             ORDER BY artists.username LIMIT $5`,
            [...filterParams(search), search.after, search.limit, viewer]
        );
    }

    async count(db: Database, filter: ArtistFilter, includeBanned = false, viewer: string | null = null): Promise<number> {
        const row = await db.queryOne<{ count: number }>(
            `SELECT count(*) FROM artists JOIN users ON users.username = artists.username
             WHERE ${matches(includeBanned)} AND ${notBlockedBy("artists.username", 4)}`,
            [...filterParams(filter), viewer]
        );
        return row!.count;
    }

    // ---- Writes ----

    async insert(db: Database, vo: ArtistVO): Promise<void> {
        const created = await db.exec(
            `INSERT INTO artists (username, biography, genres, city) VALUES ($1, $2, $3, $4)
             ON CONFLICT DO NOTHING`,
            [vo.username, vo.biography, vo.genres, vo.city]
        );
        if (created === 0) throw new DuplicateError(`Couldn't create artist "${vo.username}": the user already has an artist profile`);
    }

    async update(db: Database, username: string, changes: ArtistChanges): Promise<ArtistDetails | null> {
        // A field can be set to null, so a flag after each value says whether it was given
        return db.queryOne<ArtistDetails>(
            `UPDATE artists SET biography = CASE WHEN $3 THEN $2 ELSE biography END,
                                genres = CASE WHEN $5 THEN $4::genre[] ELSE genres END,
                                city = CASE WHEN $7 THEN $6 ELSE city END
             WHERE username = $1 RETURNING ${DETAILS}`,
            [
                username,
                changes.biography ?? null,
                changes.biography !== undefined,
                changes.genres ?? null,
                changes.genres !== undefined,
                changes.city ?? null,
                changes.city !== undefined,
            ]
        );
    }
}
