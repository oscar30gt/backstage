import { type User } from "@supabase/supabase-js";

import { Supabase } from "./client";

// ---- Types ----

/** External accounts users can log in with. */
export type OAuthProvider = "google" | "spotify";

/** A way to log in: email and password, or an external account. */
export type LoginMethod =
    {

        /** Log in with email and password. */
        provider: "password";

        /** Email of the account. */
        email: string;

        /** Password of the account. */
        password: string;
    } | {

        /** External account to log in with. */
        provider: OAuthProvider;
    };

/**
 * A way for the user of the session to confirm it's them, see `Authentication.reauthenticate`:
 * the current password, or an external account linked to theirs.
 */
export type ReauthMethod =
    {

        /** Confirm with the password of the account. */
        provider: "password";

        /** Current password of the account. */
        password: string;
    } | {

        /** External account linked to theirs to confirm with. */
        provider: OAuthProvider;
    };

/**
 * Options for methods that may send the user to another page and back (provider, email link).
 */
export interface RedirectOptions {

    /**
     * Where the user comes back to. Defaults to the current page.
     * That page must call `Authentication.finishExternalLogIn` when it loads.
     */
    redirectTo?: string;
}

/**
 * User of the current session. Only authentication data: the profile (username, name...)
 * lives in the backend, see `API.getMyProfile` in `api/endpoints.ts`.
 */
export interface AuthUser {

    /**
     * Authentication id. Matches `users.auth_id` in the database, and names the user's folder in `ImageStorage`.
     */
    id: string;

    /**
     * Email of the account, if it has one.
     */
    email: string | null;

    /**
     * Name given by an external provider (Google, Spotify), if any. Useful to prefill the profile.
     */
    name: string | null;

    /**
     * Picture given by an external provider (Google, Spotify), if any. It's their URL, so it may
     * change or stop working if the user changes it there. Useful as the default avatar.
     */
    picture: string | null;

    /**
     * Ways the account can log in with: `"email"` (password), `"google"`, `"spotify"`.
     */
    providers: string[];

    /**
     * Whether the log in of this session is the one that created the account. Supabase creates
     * one by itself the first time an unknown Google or Spotify account logs in.
     */
    isNew: boolean;
}

/**
 * Result of `Authentication.signUp`.
 */
export interface SignUpResult {

    /**
     * The new account.
     */
    user: AuthUser;

    /**
     * The email must be confirmed before the first log in, so there is no session yet.
     * Otherwise the user is already logged in.
     */
    needsConfirmation: boolean;
}

/**
 * New email and/or password for `Authentication.updateCredentials`. Missing ones stay as they are.
 */
export interface CredentialChanges {

    /**
     * New email. It's only used once confirmed from the link sent to it.
     */
    email?: string;

    /**
     * New password, at least `Authentication.MIN_PASSWORD_LENGTH` characters.
     */
    password?: string;
}

/**
 * Result of `Authentication.updateCredentials`.
 */
export interface UpdateCredentialsResult {

    /**
     * The new email must be confirmed from the link sent to it before it's used.
     */
    emailPending: boolean;
}

/** Thrown when the authentication provider rejects an operation. Its message can be shown to the user. */
export class AuthenticationError extends Error {
    name = "AuthenticationError";

    /** @param code provider's code for the error (e.g. `"email_exists"`), `null` if unknown. */
    constructor(message: string, readonly code: string | null = null) {
        super(message);
    }
}

// ---- Helpers ----

/**
 * Clear messages for the Supabase Auth error codes users can run into. The rest keep the
 * provider's message. Codes: https://supabase.com/docs/guides/auth/debugging/error-codes
 */
const MESSAGES: Record<string, string> = {
    // Coming back from Google or Spotify (the `error` parameter, not a code)
    access_denied: "Logging in was cancelled",
    // An account with that email already exists, e.g. made with email and password
    email_exists: "There's already an account with this email. Log in with it, then add this login option from your profile",
    user_already_exists: "There's already an account with this email. Log in with it, then add this login option from your profile",
    identity_already_exists: "That account is already linked to another Backstage user",
    provider_email_needs_verification: "Confirm your email with Google or Spotify first, then try again",
    // Started in another browser or tab, or took too long
    flow_state_not_found: "This log in expired or was started in another browser, try again",
    flow_state_expired: "This log in expired or was started in another browser, try again",
    bad_code_verifier: "This log in expired or was started in another browser, try again",
    bad_oauth_state: "This log in expired or was started in another browser, try again",
    invalid_credentials: "Wrong email or password",
    email_not_confirmed: "Confirm your email first: check your inbox",
    weak_password: "That password is too weak, try a longer one",
    same_password: "The new password must be different from the current one",
    signup_disabled: "Signing up is closed right now",
    over_request_rate_limit: "Too many attempts, wait a moment and try again",
    over_email_send_rate_limit: "Too many emails sent, wait a moment and try again",
};

/** An `AuthenticationError` with the clear message for `code`, if there is one. */
function authError(message: string, code?: string | null) {
    return new AuthenticationError((code && MESSAGES[code]) || message, code ?? null);
}

/** Throws the provider's error, if any, as an `AuthenticationError`. */
function check(error: { message: string; code?: string; } | null) {
    if (error) throw authError(error.message, error.code);
}

/**
 * Longest time between creating an account and its last log in for that log in to count as the
 * one that created it. Going to the provider's page and back takes a few seconds at most.
 */
const NEW_ACCOUNT_MS = 60_000;

/** Converts a Supabase user to an `AuthUser`. */
function toAuthUser(user: User): AuthUser {
    // Google and Spotify fill these with the account's display name and picture
    const meta = user.user_metadata ?? {};
    // Both dates come from Supabase, so the browser's clock doesn't matter
    const lastLogIn = user.last_sign_in_at ? Date.parse(user.last_sign_in_at) : NaN;
    return {
        id: user.id,
        email: user.email ?? null,
        name: meta.full_name ?? meta.name ?? null,
        picture: meta.picture ?? meta.avatar_url ?? null,
        providers: user.app_metadata?.providers ?? [],
        isNew: lastLogIn - Date.parse(user.created_at) < NEW_ACCOUNT_MS,
    };
}

/** Provider-specific parameters for the external login page. */
function oauthQueryParams(provider: OAuthProvider): Record<string, string> | undefined {
    // Spotify silently reuses the last account unless asked to show its dialog
    return provider === "spotify" ? { show_dialog: "true" } : undefined;
}

/** Default page to come back to: the current one, without its query. */
const defaultRedirect = () => `${window.location.origin}${window.location.pathname}`;

/** Query parameters a provider or confirmation link adds when sending the user back. */
const PROVIDER_PARAMS = ["code", "error", "error_code", "error_description"];

/** Names shown in messages about each external account. */
const PROVIDER_NAMES: Record<OAuthProvider, string> = { google: "Google", spotify: "Spotify" };

/** Where `Authentication.reauthenticate` keeps who confirmed it's them, and when. */
const REAUTHENTICATED_KEY = "backstage-reauthenticated";

/** Who confirmed it's them, and when (the browser's clock, the only one it's compared with). */
interface Reauthenticated {
    userId: string;
    at: number;
}

/**
 * Where `Authentication.reauthenticate` keeps the session it started from while the browser is
 * on the provider's page, to check it's the same account when coming back and put it back if not.
 */
const REAUTHENTICATING_KEY = "backstage-reauthenticating";

/** Session a confirmation with an external account started from. */
interface Reauthenticating {
    provider: OAuthProvider;
    userId: string;
    accessToken: string;
    refreshToken: string;
}

/** Value saved under `key` for this tab (sessionStorage), `null` if none or storage isn't available. */
function readTabValue<T>(key: string): T | null {
    try {
        const value = sessionStorage.getItem(key);
        return value ? JSON.parse(value) as T : null;
    } catch {
        return null;
    }
}

/** Saves `value` under `key` for this tab, or removes it with `null`. Skipped if storage isn't available. */
function writeTabValue(key: string, value: unknown) {
    try {
        if (value === null) sessionStorage.removeItem(key);
        else sessionStorage.setItem(key, JSON.stringify(value));
    } catch { }
}

/** Remembers that `userId` just confirmed it's them, in this tab. */
function markReauthenticated(userId: string) {
    writeTabValue(REAUTHENTICATED_KEY, { userId, at: Date.now() } satisfies Reauthenticated);
}

/** Whether `userId` confirmed it's them less than `Authentication.REAUTHENTICATION_MS` ago, in this tab. */
function reauthenticatedAs(userId: string) {
    const confirmed = readTabValue<Reauthenticated>(REAUTHENTICATED_KEY);
    return confirmed?.userId === userId && Date.now() - confirmed.at < Authentication.REAUTHENTICATION_MS;
}

/** Throws unless `userId` confirmed it's them recently, see `Authentication.reauthenticate`. */
function requireReauthentication(userId: string) {
    if (!reauthenticatedAs(userId)) throw new AuthenticationError("Confirm it's you first", "reauthentication_needed");
}

/** Removes the provider's parameters from the URL, without reloading the page. */
function clearProviderParams() {
    const url = new URL(window.location.href);
    PROVIDER_PARAMS.forEach((param) => url.searchParams.delete(param));
    window.history.replaceState(window.history.state, "", url);
}

// ---- Authentication ----

/**
 * Everything the app needs from authentication, so pages never talk to the provider
 * (currently Supabase Auth) directly. Static only: it keeps no state, the session (and whether
 * the user just confirmed it's them) lives in the browser's storage.
 *
 * Browser only.
 */
export class Authentication {

    /** Shortest password allowed, matches the Supabase Auth default. */
    static readonly MIN_PASSWORD_LENGTH = 6;

    /** How long confirming it's them lets the user change the password, see `reauthenticate`. */
    static readonly REAUTHENTICATION_MS = 5 * 60_000;

    private constructor() { }

    /**
     * Logs in. With an external account, the browser leaves for the provider's page, so the promise
     * resolves to `null` just before leaving. The provider sends the user back to `redirectTo`,
     * where `finishExternalLogIn` completes it. Email and password never create an account, but
     * Supabase creates one for an external account it doesn't know yet (it can't be turned
     * off). To refuse those, check `AuthUser.isNew` and `logOut`: the account is left as it is.
     * @returns the logged user, or `null` when redirecting to an external account.
     * @throws {AuthenticationError} if the credentials are wrong or the provider fails.
     */
    static async logIn(method: LoginMethod, options: RedirectOptions = {}): Promise<AuthUser | null> {
        const client = Supabase.client;
        if (method.provider === "password") {
            const { data, error } = await client.auth.signInWithPassword({
                email: method.email,
                password: method.password,
            });
            check(error);
            return toAuthUser(data.user);
        }

        // A normal log in: coming back mustn't be checked against an old confirmation
        writeTabValue(REAUTHENTICATING_KEY, null);
        // Saves what's needed to finish later and sends the browser to the provider
        const { error } = await client.auth.signInWithOAuth({
            provider: method.provider,
            options: {
                redirectTo: options.redirectTo ?? defaultRedirect(),
                queryParams: oauthQueryParams(method.provider),
            },
        });
        check(error);
        return null;
    }

    /**
     * Completes a log in that went through another page: an external provider (`logIn`,
     * `addLoginMethod`, `reauthenticate`) or an email link (`signUp`, `updateCredentials`).
     * Call it when the `redirectTo` page loads: it does nothing if the page wasn't opened that way.
     * It cleans its parameters from the URL.
     * @returns the logged user, or `null` if not coming back from a provider or link.
     * @throws {AuthenticationError} if the user cancelled or the provider failed, or a
     * confirmation (`reauthenticate`) came back with another account (code `"wrong_account"`):
     * the session it started from is put back.
     */
    static async finishExternalLogIn(): Promise<AuthUser | null> {
        // Read and clean the URL right away, so calling it twice (e.g. React Strict Mode)
        // doesn't try to use the same code again
        const params = new URLSearchParams(window.location.search);
        const failure = params.get("error") ?? params.get("error_description");
        const code = params.get("code");
        if (!failure && !code) return null;
        clearProviderParams();
        // Taken now, so it doesn't linger if this fails
        const reauthenticating = readTabValue<Reauthenticating>(REAUTHENTICATING_KEY);
        writeTabValue(REAUTHENTICATING_KEY, null);

        if (failure) {
            // error_code is the specific one (e.g. email_exists), error the OAuth one (e.g. access_denied)
            const errorCode = params.get("error_code") ?? failure;
            throw authError(params.get("error_description") ?? failure, errorCode);
        }

        const client = Supabase.client;
        // Trades the one-time code for a session, which is then kept in the browser's storage
        const { data, error } = await client.auth.exchangeCodeForSession(code);
        check(error);
        const user = toAuthUser(data.user);
        if (!reauthenticating) return user;

        if (user.id !== reauthenticating.userId) {
            // Another account was picked on the provider's page: back to the one that asked
            const { error: restoreError } = await client.auth.setSession({
                access_token: reauthenticating.accessToken,
                refresh_token: reauthenticating.refreshToken,
            });
            if (restoreError) {
                await client.auth.signOut({ scope: "local" });
                throw new AuthenticationError("Your session expired, log in again");
            }
            const name = PROVIDER_NAMES[reauthenticating.provider];
            throw new AuthenticationError(`That ${name} account isn't linked to yours`, "wrong_account");
        }
        markReauthenticated(user.id);
        return user;
    }

    /**
     * Creates an account with email and password, and logs in with it.
     * If the project requires confirming the email, there is no session until the link in the
     * email is opened; it leads to `redirectTo`.
     * @throws {AuthenticationError} if the email is taken, the password too weak, etc.
     */
    static async signUp(email: string, password: string, options: RedirectOptions = {}): Promise<SignUpResult> {
        const client = Supabase.client;
        const { data, error } = await client.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: options.redirectTo ?? defaultRedirect() },
        });
        check(error);
        if (!data.user) throw new AuthenticationError("The account could not be created");
        return { user: toAuthUser(data.user), needsConfirmation: !data.session };
    }

    /**
     * User of the current session, read from the browser's storage (no request).
     * @returns the user, or `null` if nobody is logged in.
     */
    static async getCurrentUser(): Promise<AuthUser | null> {
        const session = await Supabase.loadSession();
        return session ? toAuthUser(session.user) : null;
    }

    /**
     * Calls `listener` with the user of the session right away (read from the browser's
     * storage, no request), and again each time the session changes: logging in or out, a
     * linked login option, a new email... also from other tabs.
     * @returns a function that stops listening.
     */
    static onUserChange(listener: (user: AuthUser | null) => void): () => void {
        const { data } = Supabase.client.auth.onAuthStateChange((_event, session) => {
            // Supabase holds the session while it calls this: reading it here would wait forever
            setTimeout(() => listener(session ? toAuthUser(session.user) : null), 0);
        });
        return () => data.subscription.unsubscribe();
    }

    /**
     * Access token of the current session, to authenticate requests to the backend.
     * An expired token is refreshed first.
     * @returns the token, or `null` if nobody is logged in.
     */
    static async getSessionToken(): Promise<string | null> {
        const session = await Supabase.loadSession();
        return session?.access_token ?? null;
    }

    /**
     * Whether `user` confirmed it's them in this tab less than `REAUTHENTICATION_MS` ago, so
     * they can set a password. See `reauthenticate`. Reads the browser's storage (no request).
     */
    static isReauthenticated(user: AuthUser): boolean {
        return reauthenticatedAs(user.id);
    }

    /**
     * Makes the user of the session confirm it's them, as setting a password requires
     * (`updateCredentials`, `addLoginMethod`). It counts for `REAUTHENTICATION_MS`, in this tab.
     * - Password: checks it against the account's email. The session is renewed, same user.
     * - External account: the browser leaves for the provider's page, like `logIn`, and comes
     *   back to `redirectTo`, where `finishExternalLogIn` completes it. If another account is
     *   picked there, the session is put back as it was and it fails. Supabase creates an
     *   account for an unknown one, which is left as it is (see `logIn`).
     * @returns whether it's confirmed already: `false` when redirecting to an external account.
     * @throws {AuthenticationError} if nobody is logged in, the password is wrong, or the provider fails.
     */
    static async reauthenticate(method: ReauthMethod, options: RedirectOptions = {}): Promise<boolean> {
        const client = Supabase.client;
        const session = await Supabase.loadSession();
        if (!session) throw new AuthenticationError("You're not logged in");
        const userId = session.user.id;

        if (method.provider === "password") {
            const email = session.user.email;
            if (!email) throw new AuthenticationError("This account has no password yet");
            const { error } = await client.auth.signInWithPassword({ email, password: method.password });
            // The email isn't typed here, so the usual "Wrong email or password" doesn't fit
            if (error?.code === "invalid_credentials") throw new AuthenticationError("Wrong password", error.code);
            check(error);
            markReauthenticated(userId);
            return true;
        }

        writeTabValue(REAUTHENTICATING_KEY, {
            provider: method.provider,
            userId,
            accessToken: session.access_token,
            refreshToken: session.refresh_token,
        } satisfies Reauthenticating);
        const { error } = await client.auth.signInWithOAuth({
            provider: method.provider,
            options: {
                redirectTo: options.redirectTo ?? defaultRedirect(),
                queryParams: oauthQueryParams(method.provider),
            },
        });
        if (error) writeTabValue(REAUTHENTICATING_KEY, null);
        check(error);
        return false;
    }

    /**
     * Adds another way to log in to the current account:
     * - External account: links it, going through the provider's page like `logIn`.
     *   Requires "manual linking" to be enabled in the Supabase Auth settings.
     * - Email and password: sets them on the account. A new email must be confirmed before it's
     *   used. The user must have confirmed it's them first, see `reauthenticate`.
     * @throws {AuthenticationError} if nobody is logged in, the account is already linked
     * elsewhere, or a password is set without confirming it's them (`"reauthentication_needed"`).
     */
    static async addLoginMethod(method: LoginMethod, options: RedirectOptions = {}): Promise<void> {
        const client = Supabase.client;
        if (method.provider === "password") {
            const session = await Supabase.loadSession();
            if (!session) throw new AuthenticationError("You're not logged in");
            requireReauthentication(session.user.id);

            const { error } = await client.auth.updateUser({
                email: method.email,
                password: method.password,
            });
            check(error);
            return;
        }

        // Linking: coming back mustn't be checked against an old confirmation
        writeTabValue(REAUTHENTICATING_KEY, null);
        const { error } = await client.auth.linkIdentity({
            provider: method.provider,
            options: {
                redirectTo: options.redirectTo ?? defaultRedirect(),
                queryParams: oauthQueryParams(method.provider),
            },
        });
        check(error);
    }

    /**
     * Changes the email and/or password of the current account. Setting a password on an
     * account created with Google or Spotify lets it log in with email and password too.
     * A new email is only used once confirmed from the link sent to it, which leads to `redirectTo`.
     * A new password needs the user to have confirmed it's them first, see `reauthenticate`.
     * @throws {AuthenticationError} if nobody is logged in, the email is taken, the password too
     * weak, a password is set without confirming it's them (`"reauthentication_needed"`), etc.
     */
    static async updateCredentials(changes: CredentialChanges, options: RedirectOptions = {}): Promise<UpdateCredentialsResult> {
        const client = Supabase.client;
        // A clear message when there's no session, instead of the provider's
        const session = await Supabase.loadSession();
        if (!session) throw new AuthenticationError("You're not logged in");
        if (changes.password !== undefined) requireReauthentication(session.user.id);

        const { data, error } = await client.auth.updateUser(
            { email: changes.email, password: changes.password },
            { emailRedirectTo: options.redirectTo ?? defaultRedirect() },
        );
        check(error);
        // While unconfirmed, the new email waits here and the old one is still used
        return { emailPending: !!data.user.new_email };
    }

    /** Ends the session on this device. */
    static async logOut(): Promise<void> {
        const client = Supabase.client;
        // "local": only this device, other sessions of the same account stay open
        const { error } = await client.auth.signOut({ scope: "local" });
        check(error);
        writeTabValue(REAUTHENTICATED_KEY, null);
        writeTabValue(REAUTHENTICATING_KEY, null);
    }
}
