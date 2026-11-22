import { API, ApiError } from "./api/endpoints";
import { type AccountRes, type SignUpBody, type UserRes } from "./api/types";
import { errorMessage } from "./errors";
import { Authentication, type AuthUser, type OAuthProvider } from "./supabase/authentication";
import { ImageStorage } from "./supabase/images";
import { ImageError, toWebp } from "./webp";

// ---- Helpers ----

/** HTTP status of the backend for a banned account: it acts as if it was not logged in. */
const BANNED = 403;

/** HTTP status of `/me` endpoints for a user that has not signed up yet. */
const NOT_SIGNED_UP = 404;

/** Width and height of profile pictures, in pixels. Smaller pictures keep their size. */
const AVATAR_SIZE = 300;

/** Ends the session on this device, only warning if it fails. */
async function logOutQuietly() {
    await Authentication.logOut().catch((e) => console.warn("Couldn't clear the session:", e));
}

/** Whether the URL points to a file in this browser (`blob:` from `ImagePicker`, or `data:`). */
const isLocal = (url: string) => url.startsWith("blob:") || url.startsWith("data:");

/**
 * Makes a profile picture ready to save: a local one (see `isLocal`) is converted to a square
 * WebP of up to `AVATAR_SIZE` and uploaded, and its URL returned. Any other URL (e.g. a Google
 * picture) is returned as it is.
 * @throws {ImageError} if the file isn't a picture, or was freed (e.g. replaced by a later pick).
 * @throws {Error} if Storage rejects the upload (see `ImageStorage.upload`).
 */
async function uploadAvatar(picture: string): Promise<string> {
    if (!isLocal(picture)) return picture;

    let file: Blob;
    try {
        file = await (await fetch(picture)).blob();
    } catch {
        throw new ImageError("The picture is no longer available, pick it again");
    }
    return ImageStorage.upload(await toWebp(file, { width: AVATAR_SIZE, height: AVATAR_SIZE }));
}

/**
 * Deletes a picture that's no longer used, if it's in `ImageStorage`. Whatever needed it is
 * already saved by then, so failing here isn't an error for the caller.
 */
async function removeQuietly(url: string | null) {
    if (!url) return;
    await ImageStorage.remove(url).catch((e) => console.error("A picture no longer used couldn't be deleted:", e));
}

// ---- Google and Spotify ----

/**
 * What a log in with Google or Spotify is for: only `"signup"` may create an account.
 */
export type ProviderIntent = "login" | "signup";

/**
 * How a page that offers Google and Spotify was opened, see `Account.finishProviderLogIn`.
 * - `"visit"`: not coming back from anywhere, and not logged in.
 * - `"authenticated"`: not coming back from anywhere, already logged in with `profile`.
 * - `"logged-in"`: came back logged in, from the provider or a confirmation email. `profile` is
 *   `null` when the account has none yet (`/me` gave 404).
 * - `"error"`: coming back failed (e.g. the user cancelled, the account is already in use, or
 *   there's no account to log in to), or the profile couldn't be checked. `intent` is what the
 *   log in was for.
 */
export type ProviderReturn =
    | { kind: "visit" }
    | { kind: "authenticated"; profile: AccountRes }
    | { kind: "logged-in"; user: AuthUser; profile: AccountRes | null }
    | { kind: "error"; message: string; intent: ProviderIntent };

/** Names of the providers, for messages. */
const PROVIDER_NAMES: Record<string, string> = { google: "Google", spotify: "Spotify" };

/** Where `Account.logInWith` keeps the intent while the browser is on the provider's page. */
const PROVIDER_INTENT_KEY = "backstage-provider-step";

/** Name of the provider the user logged in with, for messages. */
const providerName = (user: AuthUser) => PROVIDER_NAMES[user.providers[0]] ?? "external";

/**
 * The intent saved by `Account.logInWith`, forgetting it. `null` if there is none, e.g. when
 * coming back from a confirmation email, or storage isn't available.
 */
function takeProviderIntent(): ProviderIntent | null {
    try {
        const intent = sessionStorage.getItem(PROVIDER_INTENT_KEY);
        sessionStorage.removeItem(PROVIDER_INTENT_KEY);
        if (intent === "login" || intent === "signup") return intent;
    } catch { }
    return null;
}

// ---- Account ----

/**
 * The logged user's account, for what takes more than one call: several backend endpoints, or
 * the backend together with Supabase Auth (the session) and Storage (the pictures), done
 * together so neither is left half changed. Single requests go straight through `API`.
 * Static only: it keeps no state.
 *
 * Browser only.
 */
export class Account {

    /** Valid usernames to sign up with: 3 to 30 lowercase letters, digits or underscores. */
    static readonly USERNAME_PATTERN = /^[a-z0-9_]{3,30}$/;

    private constructor() { }

    /**
     * Account of the logged user. A banned account can't use the app, so its session is
     * closed here before throwing.
     * @returns the account, or `null` if the user hasn't created its profile yet.
     * @throws {ApiError} 401 if nobody is logged in, 403 if the account is banned (its
     * message, "Your account is banned", can be shown).
     */
    static async load(): Promise<AccountRes | null> {
        try {
            return (await API.getMyProfile()).user;
        } catch (e) {
            if (!(e instanceof ApiError)) throw e;
            if (e.status === NOT_SIGNED_UP) return null;
            if (e.status === BANNED) await logOutQuietly();
            throw e;
        }
    }

    /**
     * Account of the session Supabase kept open, for pages that load it (home, profiles...).
     * Without a session there's no request. A session without a profile (someone who left
     * halfway through signing up), that the backend rejects, or of a banned account is closed
     * here, so logging in again takes them back to the profile screens (or says they're banned).
     * Don't use it while signing up: there the profile doesn't exist yet on purpose.
     * @returns the account, or `null` if logged out (or just logged out here).
     */
    static async current(): Promise<AccountRes | null> {
        if (!await Authentication.getSessionToken()) return null;

        try {
            const account = await Account.load();
            if (!account) await Authentication.logOut();
            return account;
        } catch (e) {
            if (!(e instanceof ApiError && (e.status === 401 || e.status === BANNED))) throw e;
            // load() already closed the session of a banned account
            if (e.status === 401) await Authentication.logOut();
            return null;
        }
    }

    /**
     * Starts a log in with Google or Spotify. The browser leaves for the provider's page, which
     * sends the user back to the page it started on, where `finishProviderLogIn` takes it from
     * there. `intent` is kept for this tab only (skipped if storage isn't available).
     * @throws {AuthenticationError} if it couldn't start (see `Authentication.logIn`).
     */
    static async logInWith(provider: OAuthProvider, intent: ProviderIntent): Promise<void> {
        try {
            sessionStorage.setItem(PROVIDER_INTENT_KEY, intent);
        } catch { }
        await Authentication.logIn({ provider });
    }

    /**
     * Finds out how a page that offers Google and Spotify was opened. Coming back from them or
     * from a confirmation email, it finishes the log in and asks `/me` for the profile. A normal
     * visit asks for it only if there's a session (see `current`, which closes it if it has no
     * profile). Call it once per page load.
     *
     * Only `"signup"` creates accounts, but Supabase creates one when an unknown Google or
     * Spotify account logs in. So when the intent was `"login"` and this log in created the
     * account, it logs out and fails with "no account"; the Supabase account is left as it is.
     * The other way round, signing up with an account that already existed fails with "already
     * in use" and closes the session: logging in is the way (which goes on without a profile).
     *
     * @param resumeSignUp whether a normal visit goes on with signing up, e.g. after reloading on
     * the profile screens. Then a session without a profile is kept (`"logged-in"` with `null`)
     * instead of closed.
     */
    static async finishProviderLogIn({ resumeSignUp }: { resumeSignUp: boolean }): Promise<ProviderReturn> {
        // Read even on a normal visit, so it doesn't linger for the next one
        const intent = takeProviderIntent();

        let user: AuthUser | null;
        try {
            user = await Authentication.finishExternalLogIn();
        } catch (e) {
            return { kind: "error", message: errorMessage(e), intent: intent ?? "login" };
        }

        // Reloaded halfway through signing up: goes on with the session as it is, below
        if (!user && resumeSignUp) user = await Authentication.getCurrentUser();

        if (!user) {
            // Can't be checked (e.g. backend down): show the page anyway
            const profile = await Account.current().catch(() => null);
            return profile ? { kind: "authenticated", profile } : { kind: "visit" };
        }

        if (!user.isNew && intent === "signup") {
            await logOutQuietly();
            const message = `This ${providerName(user)} account is already in use. Log in with it instead`;
            return { kind: "error", message, intent: "signup" };
        }

        try {
            const profile = await Account.load();
            if (!profile && user.isNew && intent === "login") {
                await logOutQuietly();
                const message = `There's no account for this ${providerName(user)} account yet. Sign up first`;
                return { kind: "error", message, intent: "login" };
            }
            return { kind: "logged-in", user, profile };
        } catch (e) {
            return { kind: "error", message: errorMessage(e), intent: intent ?? "login" };
        }
    }

    /**
     * Creates the profile of the logged user, right after signing up. A local picture (e.g. from
     * `ImagePicker`) is uploaded first as a square WebP; any other URL is saved as it is.
     * If the profile can't be created, the upload is deleted.
     * @returns the public profile of the new user.
     * @throws {ImageError} if the file isn't a picture.
     * @throws {ApiError} if the profile couldn't be created (see `API.signUp`).
     */
    static async create(profile: SignUpBody): Promise<UserRes> {
        const avatarUrl = profile.avatarUrl ? await uploadAvatar(profile.avatarUrl) : null;
        try {
            return (await API.signUp({ ...profile, avatarUrl })).user;
        } catch (e) {
            // Uploaded here but not saved: nobody uses it
            if (avatarUrl !== profile.avatarUrl) await removeQuietly(avatarUrl);
            throw e;
        }
    }

    /**
     * Sets the picture of the logged user, or removes it with `null`, and once saved deletes the
     * previous one. A local picture (e.g. from `ImagePicker`) is uploaded first as a square WebP;
     * any other URL is saved as it is. If saving fails, the new upload is deleted and the
     * previous picture is kept.
     * @param previous the picture it replaces, `null` if there was none.
     * @returns the account with the new picture.
     * @throws {ImageError} if the file isn't a picture.
     * @throws {ApiError} if the profile couldn't be saved (see `API.editMyProfile`).
     */
    static async setAvatar(picture: string | null, previous: string | null): Promise<AccountRes> {
        const url = picture && await uploadAvatar(picture);

        let account: AccountRes;
        try {
            account = (await API.editMyProfile({ avatarUrl: url })).user;
        } catch (e) {
            // Uploaded here but not saved: nobody uses it
            if (url !== picture) await removeQuietly(url);
            throw e;
        }

        if (previous !== url) await removeQuietly(previous);
        return account;
    }

    /**
     * Deletes the logged user's profile for good, everything that depends on it, all their
     * pictures and their login account (see `API.deleteMyProfile`). Then logs out on this device.
     * @throws {ApiError} 401 if nobody is logged in, 403 if the account is banned, 404 if it has
     * no profile, 500 if nothing could be deleted.
     */
    static async delete(): Promise<void> {
        await API.deleteMyProfile();
        // The login account no longer exists: its session is useless
        await logOutQuietly();
    }
}
