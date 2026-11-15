// The genres of the app, saved and returned as they are shown (e.g. "Hip-Hop"). Must match frontend/lib/genres.ts
// and genre_values() in database/src/ddl.sql: a test checks the three of them.

import { BAD_REQUEST_400, HttpError } from "../middleware/errors.ts";

export const GENRES = [
    "Pop", "Rock", "Indie", "Hip-Hop", "Rap", "R&B", "Reggaeton", "Latin",
    "Electronic", "Techno", "House", "Jazz", "Blues", "Soul", "Funk", "Metal",
    "Punk", "Folk", "Country", "Classical", "Flamenco", "K-Pop",
] as const;

/** One of the genres of the app */
export type Genre = typeof GENRES[number];

/** Whether the value is exactly one of the genres: no case or spaces are changed */
export const isGenre = (value: unknown): value is Genre =>
    typeof value === "string" && (GENRES as readonly string[]).includes(value);

/**
 * Checks that every value is exactly one of the genres of the app, as it is: no case or spaces are changed.
 * Empty values are ignored, and repeats are kept once.
 * @param field name of the field or parameter, for the error
 * @throws HttpError 400 "Unknown genre: <value> (in <field>)" for the first unknown one
 */
export function readGenres(values: string[], field: string): Genre[] {
    const genres = [...new Set(values.filter(value => value !== ""))];
    const unknown = genres.find(genre => !isGenre(genre));
    if (unknown !== undefined) throw new HttpError(BAD_REQUEST_400, `Unknown genre: ${unknown} (in ${field})`);
    return genres as Genre[];
}
