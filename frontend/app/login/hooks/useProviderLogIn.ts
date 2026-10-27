import { useState } from "react";
import { authentication, OAuthProvider } from "../../../lib/authentication";
import { errorMessage } from "../flow";

/**
 * Starts a log in with Google or Spotify. The browser leaves for the provider's page, which sends
 * the user back to this page; `useResumeAccount` takes it from there. Logging in and signing up
 * are the same here: the account is created if it doesn't exist.
 *
 * @param initialError error to show from the start, e.g. after coming back from a cancelled log in.
 * @returns
 * - `logInWith`: starts the log in with a provider.
 * - `pending`: whether one has started. It stays on, as the browser is leaving the page.
 * - `error`: why it couldn't start, empty otherwise.
 */
export function useProviderLogIn(initialError = "") {
    const [pending, setPending] = useState(false);
    const [error, setError] = useState(initialError);

    async function logInWith(provider: OAuthProvider) {
        setPending(true);
        setError("");
        try {
            await authentication.logIn({ provider });
        } catch (e) {
            setError(errorMessage(e));
            setPending(false);
        }
    }

    return { logInWith, pending, error };
}
