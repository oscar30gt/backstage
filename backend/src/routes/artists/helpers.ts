// Helpers shared by the routes that work with artists. Not a route: it only converts and finds artists.

import type { Database } from "../../lib/database.ts";
import { HttpError, NOT_FOUND_404 } from "../../middleware/errors.ts";
import { ArtistDAO, type ArtistDetails } from "../../tables/artists.ts";

/**
 * The artist with the given username.
 * @param includeBanned whether banned artists are found too
 * @param viewer username of the user making the request, or null. The artists that block it are not found
 * @throws HttpError 404 if there is no such artist
 */
export async function findArtist(db: Database, username: string, includeBanned = false, viewer: string | null = null): Promise<ArtistDetails> {
    const artist = await ArtistDAO.findByUsername(db, username, includeBanned, viewer);
    if (!artist) throw new HttpError(NOT_FOUND_404, "Artist not found");
    return artist;
}
