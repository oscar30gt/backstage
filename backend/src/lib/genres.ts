// The genres of the app, in lowercase. Must match frontend/lib/genres.ts (display names, lowercased)
// and genre_values() in database/src/ddl.sql: a test checks the three of them.

import { BAD_REQUEST_400, HttpError } from "../middleware/errors.ts";

export const GENRES = [
    "pop", "rock", "indie", "hip-hop", "rap", "r&b", "reggaeton", "latin",
    "electronic", "techno", "house", "jazz", "blues", "soul", "funk", "metal",
    "punk", "folk", "country", "classical", "flamenco", "k-pop",
] as const;

/** One of the genres of the app, as saved (lowercase) */
export type Genre = typeof GENRES[number];

/** Whether the value is one of the genres, as saved (lowercase) */
export const isGenre = (value: unknown): value is Genre =>
    typeof value === "string" && (GENRES as readonly string[]).includes(value);

/**
 * Genres as they are saved and searched: trimmed and lowercased, without empty ones or repeats.
 */
export const toGenres = (genres: string[]): string[] =>
    [...new Set(genres.map(genre => genre.trim().toLowerCase()).filter(genre => genre !== ""))];

/**
 * Normalizes the genres with `toGenres` and checks that every one is a genre of the app.
 * @param field name of the field or parameter, for the error
 * @throws HttpError 400 "Unknown genre: <value> (in <field>)" for the first unknown one
 */
export function readGenres(values: string[], field: string): Genre[] {
    const genres = toGenres(values);
    const unknown = genres.find(genre => !isGenre(genre));
    if (unknown !== undefined) throw new HttpError(BAD_REQUEST_400, `Unknown genre: ${unknown} (in ${field})`);
    return genres as Genre[];
}
