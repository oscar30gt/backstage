/**
 * Genres of the app, a fixed list: the backend only accepts these (posts and the favorites
 * picked while signing up), written exactly like this, and saves them as they are.
 * Must match `backend/src/lib/genres.ts` and `genre_values()` in `database/src/ddl.sql`, in the
 * same order: a backend test checks it.
 */
export const GENRES = [
    "Pop", "Rock", "Indie", "Hip-Hop", "Rap", "R&B", "Reggaeton", "Latin",
    "Electronic", "Techno", "House", "Jazz", "Blues", "Soul", "Funk", "Metal",
    "Punk", "Folk", "Country", "Classical", "Flamenco", "K-Pop",
];

/** Exact number of favorite genres a user picks while signing up. */
export const FAVORITE_GENRES = 3;
