import { createClient as createSupabaseClient, SupabaseClient, User } from "@supabase/supabase-js";

/** External accounts users can log in with. */
export type OAuthProvider = "google" | "spotify";

/** A way to log in: email and password, or an external account. */
export type LoginMethod =
    | { provider: "password"; email: string; password: string }
    | { provider: OAuthProvider };

/** Options for methods that may send the user to another page and back (provider, email link). */
export interface RedirectOptions {
    /**
     * Where the user comes back to. Defaults to the current page.
     * That page must call `Authentication.finishExternalLogIn` when it loads.
     */
    redirectTo?: string;
}

/**
 * User of the current session. Only authentication data: the profile (username, name...)
 * lives in the backend, see `Profiles` in `profiles.ts`.
 */
export interface AuthUser {
    /** Authentication id. Matches `users.auth_id` in the database. */
    id: string;
    /** Email of the account, if it has one. */
    email: string | null;
    /** Name given by an external provider (Google, Spotify), if any. Useful to prefill the profile. */
    name: string | null;
    /** Ways the account can log in with: `"email"` (password), `"google"`, `"spotify"`. */
    providers: string[];
}

/** Result of `Authentication.signUp`. */
export interface SignUpResult {
    /** The new account. */
    user: AuthUser;
    /**
     * The email must be confirmed before the first log in, so there is no session yet.
     * Otherwise the user is already logged in.
     */
    needsConfirmation: boolean;
}

/** New email and/or password for `Authentication.updateCredentials`. Missing ones stay as they are. */
export interface CredentialChanges {
    email?: string;
    password?: string;
}

/** Result of `Authentication.updateCredentials`. */
export interface UpdateCredentialsResult {
    /** The new email must be confirmed from the link sent to it before it's used. */
    emailPending: boolean;
}

/** Thrown when the authentication provider rejects an operation. Its message can be shown to the user. */
export class AuthenticationError extends Error {
    name = "AuthenticationError";
}

// -------- Supabase helpers (private to this module) -----------------------------------

/**
 * Creates a Supabase client for a single operation. Nothing is kept alive between operations:
 * the session lives in the browser's storage, so every client picks it up from there.
 */
function createClient(): SupabaseClient {
    return createSupabaseClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
        {
            auth: {
                persistSession: true,
                // No background timer: getSession() refreshes an expired token when asked for it
                autoRefreshToken: false,
                // Coming back from a provider or link is handled once, by finishExternalLogIn(),
                // instead of by every client that happens to be created on that page
                detectSessionInUrl: false,
                flowType: "pkce",
            },
        },
    );
}

/** Runs `task` with a fresh client and closes it afterwards, even if the task fails. */
async function withClient<T>(task: (client: SupabaseClient) => Promise<T>): Promise<T> {
    const client = createClient();
    try {
        return await task(client);
    } finally {
        // Stops its listeners, timers and cross-tab channel
        await client.auth.dispose();
    }
}

/**
 * Current session, or `null` if there is none. A stored session that can no longer be used
 * (e.g. its refresh token expired or was revoked) is cleared and counts as logged out,
 * instead of failing every request that needs it.
 */
async function loadSession(client: SupabaseClient) {
    const { data, error } = await client.auth.getSession();
    if (!error) return data.session;

    console.warn("Discarding a session that can't be used:", error.message);
    await client.auth.signOut({ scope: "local" });
    return null;
}

/** Throws the provider's error, if any, as an `AuthenticationError`. */
function check(error: { message: string } | null) {
    if (error) throw new AuthenticationError(error.message);
}

/** Converts a Supabase user to an `AuthUser`. */
function toAuthUser(user: User): AuthUser {
    // Google and Spotify fill these with the account's display name
    const meta = user.user_metadata ?? {};
    return {
        id: user.id,
        email: user.email ?? null,
        name: meta.full_name ?? meta.name ?? null,
        providers: user.app_metadata?.providers ?? [],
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

/** Removes the provider's parameters from the URL, without reloading the page. */
function clearProviderParams() {
    const url = new URL(window.location.href);
    PROVIDER_PARAMS.forEach((param) => url.searchParams.delete(param));
    window.history.replaceState(window.history.state, "", url);
}

// -------- Public API ------------------------------------------------------------------

/**
 * Everything the app needs from authentication, so pages never talk to the provider
 * (currently Supabase Auth) directly. Static only: it keeps no state, the session lives
 * in the browser's storage.
 *
 * Browser only.
 */
export class Authentication {

    /** Shortest password allowed, matches the Supabase Auth default. */
    static readonly MIN_PASSWORD_LENGTH = 6;

    private constructor() { }

    /**
     * Logs in. With an external account, the browser leaves for the provider's page, so the promise
     * resolves to `null` just before leaving. The provider sends the user back to `redirectTo`,
     * where `finishExternalLogIn` completes it. Accounts that don't exist yet are created.
     * @returns the logged user, or `null` when redirecting to an external account.
     * @throws {AuthenticationError} if the credentials are wrong or the provider fails.
     */
    static logIn(method: LoginMethod, options: RedirectOptions = {}): Promise<AuthUser | null> {
        return withClient(async (client) => {
            if (method.provider === "password") {
                const { data, error } = await client.auth.signInWithPassword({
                    email: method.email,
                    password: method.password,
                });
                check(error);
                return toAuthUser(data.user);
            }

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
        });
    }

    /**
     * Completes a log in that went through another page: an external provider (`logIn`,
     * `addLoginMethod`) or an email link (`signUp`, `updateCredentials`).
     * Call it when the `redirectTo` page loads: it does nothing if the page wasn't opened that way.
     * It cleans its parameters from the URL.
     * @returns the logged user, or `null` if not coming back from a provider or link.
     * @throws {AuthenticationError} if the user cancelled or the provider failed.
     */
    static async finishExternalLogIn(): Promise<AuthUser | null> {
        // Read and clean the URL right away, so calling it twice (e.g. React Strict Mode)
        // doesn't try to use the same code again
        const params = new URLSearchParams(window.location.search);
        const failure = params.get("error_description") ?? params.get("error");
        const code = params.get("code");
        if (!failure && !code) return null;
        clearProviderParams();

        if (failure) throw new AuthenticationError(failure);

        return withClient(async (client) => {
            // Trades the one-time code for a session, which is then kept in the browser's storage
            const { data, error } = await client.auth.exchangeCodeForSession(code);
            check(error);
            return toAuthUser(data.user);
        });
    }

    /**
     * Creates an account with email and password, and logs in with it.
     * If the project requires confirming the email, there is no session until the link in the
     * email is opened; it leads to `redirectTo`.
     * @throws {AuthenticationError} if the email is taken, the password too weak, etc.
     */
    static signUp(email: string, password: string, options: RedirectOptions = {}): Promise<SignUpResult> {
        return withClient(async (client) => {
            const { data, error } = await client.auth.signUp({
                email,
                password,
                options: { emailRedirectTo: options.redirectTo ?? defaultRedirect() },
            });
            check(error);
            if (!data.user) throw new AuthenticationError("The account could not be created");
            return { user: toAuthUser(data.user), needsConfirmation: !data.session };
        });
    }

    /**
     * User of the current session, read from the browser's storage (no request).
     * @returns the user, or `null` if nobody is logged in.
     */
    static getCurrentUser(): Promise<AuthUser | null> {
        return withClient(async (client) => {
            const session = await loadSession(client);
            return session ? toAuthUser(session.user) : null;
        });
    }

    /**
     * Access token of the current session, to authenticate requests to the backend.
     * An expired token is refreshed first.
     * @returns the token, or `null` if nobody is logged in.
     */
    static getSessionToken(): Promise<string | null> {
        return withClient(async (client) => {
            const session = await loadSession(client);
            return session?.access_token ?? null;
        });
    }

    /**
     * Adds another way to log in to the current account:
     * - External account: links it, going through the provider's page like `logIn`.
     *   Requires "manual linking" to be enabled in the Supabase Auth settings.
     * - Email and password: sets them on the account. A new email must be confirmed before it's used.
     * @throws {AuthenticationError} if nobody is logged in, or the account is already linked elsewhere.
     */
    static addLoginMethod(method: LoginMethod, options: RedirectOptions = {}): Promise<void> {
        return withClient(async (client) => {
            if (method.provider === "password") {
                const { error } = await client.auth.updateUser({
                    email: method.email,
                    password: method.password,
                });
                check(error);
                return;
            }

            const { error } = await client.auth.linkIdentity({
                provider: method.provider,
                options: {
                    redirectTo: options.redirectTo ?? defaultRedirect(),
                    queryParams: oauthQueryParams(method.provider),
                },
            });
            check(error);
        });
    }

    /**
     * Changes the email and/or password of the current account. Setting a password on an
     * account created with Google or Spotify lets it log in with email and password too.
     * A new email is only used once confirmed from the link sent to it, which leads to `redirectTo`.
     * @throws {AuthenticationError} if nobody is logged in, the email is taken, the password too weak, etc.
     */
    static updateCredentials(changes: CredentialChanges, options: RedirectOptions = {}): Promise<UpdateCredentialsResult> {
        return withClient(async (client) => {
            // A clear message when there's no session, instead of the provider's
            if (!await loadSession(client)) throw new AuthenticationError("You're not logged in");

            const { data, error } = await client.auth.updateUser(
                { email: changes.email, password: changes.password },
                { emailRedirectTo: options.redirectTo ?? defaultRedirect() },
            );
            check(error);
            // While unconfirmed, the new email waits here and the old one is still used
            return { emailPending: !!data.user.new_email };
        });
    }

    /** Ends the session on this device. */
    static logOut(): Promise<void> {
        return withClient(async (client) => {
            // "local": only this device, other sessions of the same account stay open
            const { error } = await client.auth.signOut({ scope: "local" });
            check(error);
        });
    }
}
