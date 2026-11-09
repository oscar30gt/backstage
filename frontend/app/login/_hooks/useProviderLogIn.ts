import { useState } from "react";

import { errorMessage } from "@/lib/errors";
import { Authentication, type OAuthProvider } from "@/lib/supabase/authentication";

import { type ProviderStep, rememberProviderStep } from "../_utils/flow";

/**
 * Hook that starts a log in with Google or Spotify. The browser leaves for the provider's page, which sends
 * the user back to this page; `useProviderReturn` takes it from there. Only the sign up screen
 * creates accounts: from the login screen it fails if the provider's account has none yet.
 *
 * @param step screen it's used on, to come back to it if the log in fails.
 * @param initialError error to show from the start, e.g. after coming back from a cancelled log in.
 * @returns
 * - `logInWith`: starts the log in with a provider.
 * - `pending`: whether one has started. It stays on, as the browser is leaving the page.
 * - `error`: why it couldn't start, empty otherwise.
 */
export function useProviderLogIn(step: ProviderStep, initialError = "") {
    const [pending, setPending] = useState(false);
    const [error, setError] = useState(initialError);

    async function logInWith(provider: OAuthProvider) {
        setPending(true);
        setError("");
        try {
            rememberProviderStep(step);
            await Authentication.logIn({ provider });
        } catch (e) {
            setError(errorMessage(e));
            setPending(false);
        }
    }

    return { logInWith, pending, error };
}
