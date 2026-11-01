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
    /** Unique username, see `Profiles.USERNAME_PATTERN`. Kept in lowercase as typed. */
    username: string;
    /** Full name. Optional: the username is used when it's empty, see `displayName`. */
    name: string;
    /** Display names of the chosen genres, see `GENRES`. */
    genres: string[];
    /**
     * Picture URL. Starts as the one given by Google or Spotify, if any. A picked one is a local
     * URL, only uploaded when the profile is created (so pictures picked and then changed
     * aren't), and then replaced by its Supabase URL.
     */
    avatarUrl: string | null;
}

/** Starting value of `ProfileForm`. */
export const EMPTY_PROFILE: ProfileForm = {
    username: "",
    name: "",
    genres: [],
    avatarUrl: null,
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

/** Name to save and show: the full name, or the username when it's empty. */
export const displayName = (form: ProfileForm) => form.name.trim() || form.username;

/** First word of a name, to greet the user. Empty if there is none. */
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";

/** Screens that offer Google and Spotify. Coming back from them with an error returns to the one it started on. */
export type ProviderStep = "login" | "signup-credentials";

/** Where `rememberProviderStep` keeps it while the browser is on the provider's page. */
const PROVIDER_STEP_KEY = "backstage-provider-step";

/**
 * Saves the screen a log in with Google or Spotify starts on, to come back to it if it fails.
 * Kept for this tab only (sessionStorage), and skipped if storage isn't available.
 */
export function rememberProviderStep(step: ProviderStep) {
    try {
        sessionStorage.setItem(PROVIDER_STEP_KEY, step);
    } catch { }
}

/**
 * The screen saved by `rememberProviderStep`, forgetting it.
 * `null` if there is none, e.g. when coming back from a confirmation email.
 */
export function takeProviderStep(): ProviderStep | null {
    try {
        const step = sessionStorage.getItem(PROVIDER_STEP_KEY);
        sessionStorage.removeItem(PROVIDER_STEP_KEY);
        if (step === "login" || step === "signup-credentials") return step;
    } catch { }
    return null;
}

/** Text to show for a caught error. */
export const errorMessage = (error: unknown) =>
    error instanceof Error ? error.message : "Something went wrong, try again";
