/**
 * Display names of the genres of the app, a fixed list: the backend only accepts these
 * (posts, artists and the favorites picked while signing up), and saves them in lowercase.
 * Must match `backend/src/lib/genres.ts` and `genre_values()` in `database/src/ddl.sql`,
 * lowercased and in the same order: a backend test checks it.
 */
export const GENRES = [
    "Pop", "Rock", "Indie", "Hip-Hop", "Rap", "R&B", "Reggaeton", "Latin",
    "Electronic", "Techno", "House", "Jazz", "Blues", "Soul", "Funk", "Metal",
    "Punk", "Folk", "Country", "Classical", "Flamenco", "K-Pop",
];

/**
 * The value a genre is saved and searched as, given its display name.
 *
 * @example
 * genreValue("Hip-Hop"); // "hip-hop"
 */
export const genreValue = (name: string): string => name.toLowerCase();

/**
 * The display name of a saved genre, or the value itself if it isn't one of `GENRES`.
 *
 * @example
 * genreLabel("r&b"); // "R&B"
 */
export const genreLabel = (value: string): string =>
    GENRES.find((name) => genreValue(name) === value) ?? value;
