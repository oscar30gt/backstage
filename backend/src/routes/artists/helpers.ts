// Helpers shared by the routes that work with artists. Not a route: it only converts and finds artists.

import type { Database } from "../../lib/database.ts";
import { HttpError, NOT_FOUND_404 } from "../../middleware/errors.ts";
import { ArtistDAO, type ArtistDetails } from "../../tables/artists.ts";

/**
 * Genre tags as they are saved and searched: trimmed and lowercased, without empty ones or repeats.
 */
export const toGenres = (genres: string[]): string[] =>
    [...new Set(genres.map(genre => genre.trim().toLowerCase()).filter(genre => genre !== ""))];

/**
 * The artist with the given username.
 * @param includeBanned whether banned artists are found too
 * @throws HttpError 404 if there is no such artist
 */
export async function findArtist(db: Database, username: string, includeBanned = false): Promise<ArtistDetails> {
    const artist = await ArtistDAO.findByUsername(db, username, includeBanned);
    if (!artist) throw new HttpError(NOT_FOUND_404, "Artist not found");
    return artist;
}
