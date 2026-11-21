import type { PgTransaction } from "../database.ts";
import type { ArtistChanges, ArtistDAO, ArtistDetails, ArtistFilter, ArtistSearch, ArtistVO } from "../../../tables/artists.ts";
import { hideBanned, notBlockedBy, userNotBanned } from "../utils/moderation.ts";
import { contains } from "../utils/sql.ts";


/** Columns of the "artists" table */
const COLS = "artists.username, artists.biography, artists.city";

/** Columns of the "artists" table, plus the number of its followers that are not banned */
const DETAILS = `${COLS},
    (SELECT count(*) FROM following f WHERE f.artist = artists.username AND ${userNotBanned("f.follower")}) AS followers`;

/** Hides banned artists */
const visible = (includeBanned: boolean): string =>
    hideBanned(includeBanned, userNotBanned("artists.username"));

/** The artists a filter matches, using the placeholders $1 and $2 (see `filterParams`). Needs "users" joined */
const matches = (includeBanned: boolean): string =>
    `($1::text IS NULL OR users.username ILIKE $1 OR users.name ILIKE $1)
     AND ($2::boolean IS NULL OR users.is_banned = $2)
     AND ${hideBanned(includeBanned, "NOT users.is_banned")}`;

/** The values of the placeholders $1 and $2 of `matches` */
const filterParams = ({ query, isBanned }: ArtistFilter): unknown[] =>
    [query === null ? null : contains(query), isBanned ?? null];

/** PostgreSQL implementation of `ArtistDAO`. */
export class PgArtistDAO implements ArtistDAO {

    // ---- Reads ----

    async findByUsername(t: PgTransaction, username: string, includeBanned = false, viewer: string | null = null): Promise<ArtistDetails | null> {
        return t.queryOne<ArtistDetails>(
            `SELECT ${DETAILS} FROM artists
             WHERE username = $1 AND ${visible(includeBanned)} AND ${notBlockedBy("artists.username", 2)}`,
            [username, viewer]
        );
    }

    async exists(t: PgTransaction, username: string): Promise<boolean> {
        const row = await t.queryOne<{ exists: boolean }>(
            "SELECT EXISTS (SELECT 1 FROM artists WHERE username = $1) AS exists",
            [username]
        );
        return row!.exists;
    }

    async search(t: PgTransaction, search: ArtistSearch, includeBanned = false, viewer: string | null = null): Promise<ArtistDetails[]> {
        return t.query<ArtistDetails>(
            `SELECT ${DETAILS} FROM artists JOIN users ON users.username = artists.username
             WHERE ${matches(includeBanned)} AND ${notBlockedBy("artists.username", 5)}
               AND ($3::text IS NULL OR artists.username > $3)
             ORDER BY artists.username LIMIT $4`,
            [...filterParams(search), search.after, search.limit, viewer]
        );
    }

    async count(t: PgTransaction, filter: ArtistFilter, includeBanned = false, viewer: string | null = null): Promise<number> {
        const row = await t.queryOne<{ count: number }>(
            `SELECT count(*) FROM artists JOIN users ON users.username = artists.username
             WHERE ${matches(includeBanned)} AND ${notBlockedBy("artists.username", 3)}`,
            [...filterParams(filter), viewer]
        );
        return row!.count;
    }

    // ---- Writes ----

    async insert(t: PgTransaction, vo: ArtistVO): Promise<boolean> {
        return await t.exec(
            `INSERT INTO artists (username, biography, city) VALUES ($1, $2, $3)
             ON CONFLICT DO NOTHING`,
            [vo.username, vo.biography, vo.city]
        ) > 0;
    }

    async update(t: PgTransaction, username: string, changes: ArtistChanges): Promise<ArtistDetails | null> {
        // A field can be set to null, so a flag after each value says whether it was given
        return t.queryOne<ArtistDetails>(
            `UPDATE artists SET biography = CASE WHEN $3 THEN $2 ELSE biography END,
                                city = CASE WHEN $5 THEN $4 ELSE city END
             WHERE username = $1 RETURNING ${DETAILS}`,
            [
                username,
                changes.biography ?? null,
                changes.biography !== undefined,
                changes.city ?? null,
                changes.city !== undefined,
            ]
        );
    }
}
