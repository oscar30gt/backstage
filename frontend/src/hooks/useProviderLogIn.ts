import { useState } from "react";

import { Account, type ProviderIntent } from "@/lib/account";
import { errorMessage } from "@/lib/errors";
import { type OAuthProvider } from "@/lib/supabase/authentication";

/**
 * Hook that starts a log in with Google or Spotify, see `Account.logInWith`. The browser leaves
 * for the provider's page, which sends the user back to this page, where
 * `Account.finishProviderLogIn` takes it from there.
 *
 * @param intent what it's for: only `"signup"` creates accounts.
 * @param initialError error to show from the start, e.g. after coming back from a cancelled log in.
 * @returns
 * - `logInWith`: starts the log in with a provider.
 * - `pending`: whether one has started. It stays on, as the browser is leaving the page.
 * - `error`: why it couldn't start, empty otherwise.
 *
 * @example
 * const provider = useProviderLogIn("login", externalError);
 * <ProviderButton provider="google" disabled={provider.pending} onClick={() => provider.logInWith("google")} />
 */
export function useProviderLogIn(intent: ProviderIntent, initialError = "") {
    const [pending, setPending] = useState(false);
    const [error, setError] = useState(initialError);

    async function logInWith(provider: OAuthProvider) {
        setPending(true);
        setError("");
        try {
            await Account.logInWith(provider, intent);
        } catch (e) {
            setError(errorMessage(e));
            setPending(false);
        }
    }

    return { logInWith, pending, error };
}
