/** Screens of the login flow. */
export type Step =
    | "welcome"
    | "login"
    | "signup-credentials"
    | "signup-profile"
    | "signup-genres"
    | "done";

/**
 * Profile the user fills in after creating the account. It lives in the page, not in the
 * screens, so it survives moving between them. Email and password aren't here: the screens
 * that ask for them keep them and use them right away.
 */
export interface ProfileForm {
    /** Unique username, see `USERNAME_PATTERN`. Kept in lowercase as typed. */
    username: string;
    /** Full name. Optional: the username is used when it's empty, see {@link displayName}. */
    name: string;
    /** Display names of the chosen genres, see {@link GENRES}. */
    genres: string[];
}

/** Starting value of {@link ProfileForm}. */
export const EMPTY_PROFILE: ProfileForm = {
    username: "",
    name: "",
    genres: [],
};

/** Props shared by the screens that read and edit the profile. */
export interface FormStepProps {
    /** Current values. */
    form: ProfileForm;
    /** Changes some fields, keeping the rest. */
    update: (patch: Partial<ProfileForm>) => void;
}

/**
 * Genres offered while signing up. They're free text in the database
 * (artists.genres, posts.genre), so they're saved in lowercase.
 */
export const GENRES = [
    "Pop", "Rock", "Indie", "Hip-Hop", "Rap", "R&B", "Reggaeton", "Latin",
    "Electronic", "Techno", "House", "Jazz", "Blues", "Soul", "Funk", "Metal",
    "Punk", "Folk", "Country", "Classical", "Flamenco", "K-Pop",
];

/** Exact number of genres to pick. */
export const MAX_GENRES = 3;

/** Shortest password allowed, matches the Supabase Auth default. */
export const MIN_PASSWORD_LENGTH = 6;

/** Name to save and show: the full name, or the username when it's empty. */
export const displayName = (form: ProfileForm) => form.name.trim() || form.username;

/** First word of a name, to greet the user. Empty if there is none. */
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";

/** Text to show for a caught error. */
export const errorMessage = (error: unknown) =>
    error instanceof Error ? error.message : "Something went wrong, try again";
