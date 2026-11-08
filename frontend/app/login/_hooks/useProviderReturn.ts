import { useEffect, useRef } from "react";
import { Authentication, AuthUser } from "../../../lib/supabase/authentication";
import { Account } from "../../../lib/account";
import type { UserRes } from "../../../lib/api/types";
import { errorMessage } from "../../../lib/errors";
import { ProviderStep, takeProviderStep } from "../_utils/flow";

/**
 * What to do once the page knows how it was opened.
 */
export interface ProviderReturnHandlers {

    /**
     * Normal visit: not coming back from anywhere, and not logged in.
     */
    onVisit: () => void;

    /**
     * Normal visit of someone already logged in with a profile: nothing to do here.
     */
    onAuthenticated: (profile: UserRes) => void;

    /**
     * Came back logged in from Google, Spotify or a confirmation email.
     * `profile` is `null` when the account has none yet (`/me` gave 404).
     */
    onLoggedIn: (user: AuthUser, profile: UserRes | null) => void;

    /**
     * Coming back failed (e.g. the user cancelled, the email already has an account, or there's
     * no account to log in to), or the profile couldn't be checked. `step` is the screen the log
     * in started on.
     */
    onError: (message: string, step: ProviderStep) => void;

    /**
     * Whether a normal visit goes on with signing up, e.g. after reloading on the profile
     * screens. Then a session without a profile is kept (`onLoggedIn` with `null`) instead of
     * closed (see `Account.current`). Asked once, on load.
     */
    resumeSignUp: () => boolean;
}

/** Names of the providers, for messages. */
const PROVIDER_NAMES: Record<string, string> = { google: "Google", spotify: "Spotify" };

/** Message for logging in with an external account that hasn't signed up. */
function noAccountMessage(user: AuthUser) {
    const name = PROVIDER_NAMES[user.providers[0]];
    return `There's no account for this ${name ?? "external"} account yet. Sign up first`;
}

/** Message for signing up with an external account that already has an account. */
function takenMessage(user: AuthUser) {
    const name = PROVIDER_NAMES[user.providers[0]];
    return `This ${name ?? "external"} account is already in use. Log in with it instead`;
}

/**
 * Decides how the login page starts. Coming back from Google, Spotify or a confirmation
 * email, it finishes the log in and asks `/me` for the profile, so the page opens on the
 * right screen straight away. A normal visit asks for the profile only if there's a session
 * (see `Account.current`, which closes it if it has no profile).
 *
 * Only the sign up screen creates accounts, but Supabase creates one when an unknown Google or
 * Spotify account logs in. So when it started on the login screen and this log in created the
 * account, it logs out and fails with "no account"; the Supabase account is left as it is. The other way round, signing up with an
 * account that already existed fails with "already in use" and closes the session: that's
 * what the login screen is for (which goes on to the profile screens if it has no profile).
 *
 * @example
 * useProviderReturn({ onVisit, onAuthenticated, onLoggedIn, onError, resumeSignUp });
 */
export function useProviderReturn({ onVisit, onAuthenticated, onLoggedIn, onError, resumeSignUp }: ProviderReturnHandlers) {
    // Only once per page load, even if React runs the effect twice (Strict Mode)
    const started = useRef(false);

    useEffect(() => {
        if (started.current) return;
        started.current = true;

        // Read even on a normal visit, so it doesn't linger for the next one
        const step = takeProviderStep();

        (async () => {
            let user: AuthUser | null;
            try {
                user = await Authentication.finishExternalLogIn();
            } catch (e) {
                return onError(errorMessage(e), step ?? "login");
            }

            // Reloaded halfway through signing up: goes on with the session as it is, below
            if (!user && resumeSignUp()) user = await Authentication.getCurrentUser();

            if (!user) {
                // Can't be checked (e.g. backend down): show the page anyway
                const profile = await Account.current().catch(() => null);
                return profile ? onAuthenticated(profile) : onVisit();
            }

            if (!user.isNew && step === "signup") {
                await Authentication.logOut()
                    .catch((e) => console.warn("Couldn't clear the session:", e));
                return onError(takenMessage(user), "signup");
            }

            try {
                const profile = await Account.load();
                if (!profile && user.isNew && step === "login") {
                    await Authentication.logOut()
                        .catch((e) => console.warn("Couldn't clear the session:", e));
                    return onError(noAccountMessage(user), "login");
                }
                onLoggedIn(user, profile);
            } catch (e) {
                onError(errorMessage(e), step ?? "login");
            }
        })();
        // No dependencies: it runs once, on load
    }, []);
}
