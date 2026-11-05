/** Screens of the login flow, as they're written in the URL (`/login?page=signup`). */
export const STEPS = ["welcome", "login", "signup", "profile", "genres", "done"] as const;

/** A screen of the login flow, see `STEPS`. */
export type Step = typeof STEPS[number];

/**
 * The screen in the URL, `/login?page=signup`, so reloading keeps it and the browser's
 * buttons move between screens. It's written with the browser's own history (which Next
 * follows), so the URL changes right away, together with the screen.
 *
 * Browser only.
 */
export class StepUrl {

    /** Query parameter that keeps the screen. */
    private static readonly PARAM = "page";

    private constructor() { }

    /** The screen in the current URL, or `null` if there's none or it isn't one. */
    static read(): Step | null {
        const page = new URLSearchParams(window.location.search).get(StepUrl.PARAM);
        return STEPS.find((step) => step === page) ?? null;
    }

    /** Puts `step` in the URL as a new history entry. */
    static push(step: Step) {
        window.history.pushState(null, "", StepUrl.urlOf(step));
    }

    /** Puts `step` in the URL in place of the current one. */
    static replace(step: Step) {
        // Keeps the entry's state, where Next keeps its own
        window.history.replaceState(window.history.state, "", StepUrl.urlOf(step));
    }

    private static urlOf(step: Step) {
        return `${window.location.pathname}?${StepUrl.PARAM}=${step}`;
    }
}

/**
 * Profile the user fills in after creating the account. It lives in the page, not in the
 * screens, so it survives moving between them. Email and password aren't here: the screens
 * that ask for them keep them and use them right away.
 */
export interface ProfileForm {
    /** Unique username, see `Account.USERNAME_PATTERN`. Kept in lowercase as typed. */
    username: string;
    /** Full name. Optional: the username is used when it's empty, see `displayName`. */
    name: string;
    /** Display names of the chosen genres, see `GENRES`. */
    genres: string[];
    /**
     * Picture URL. Starts as the one given by Google or Spotify, if any. A picked one is a local
     * URL, only uploaded when the profile is created (so pictures picked and then changed
     * aren't), see `Account.create`.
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
export type ProviderStep = "login" | "signup";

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
        if (step === "login" || step === "signup") return step;
    } catch { }
    return null;
}

/** Text to show for a caught error. */
export const errorMessage = (error: unknown) =>
    error instanceof Error ? error.message : "Something went wrong, try again";
