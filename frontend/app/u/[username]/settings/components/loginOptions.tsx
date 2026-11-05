import { useState } from "react";
import { ProviderButton } from "../../../../../components/buttons/providerButton";
import { FormError } from "../../../../../components/forms/formError";
import { Typography } from "../../../../../components/typography";
import { Authentication, OAuthProvider } from "../../../../../lib/supabase/authentication";
import { errorMessage } from "../../../../login/flow";

/** Props of `LoginOptions`. */
export interface LoginOptionsProps {
    /** Ways the account can already log in with, see `AuthUser.providers`. */
    providers: string[];
}

/** External accounts that can be added, with the name shown once linked. */
const OPTIONS: { provider: OAuthProvider; name: string }[] = [
    { provider: "google", name: "Google" },
    { provider: "spotify", name: "Spotify" },
];

/**
 * Lets the logged in account also log in with Google or Spotify. Linking goes through the
 * provider's page and comes back to this page, which finishes it on load.
 */
export function LoginOptions({ providers }: LoginOptionsProps) {
    const [pending, setPending] = useState(false);
    const [error, setError] = useState("");

    async function add(provider: OAuthProvider) {
        setPending(true);
        setError("");
        try {
            // Leaves for the provider's page when it works
            await Authentication.addLoginMethod({ provider });
        } catch (e) {
            setError(errorMessage(e));
            setPending(false);
        }
    }

    return <div>
        {OPTIONS.map(({ provider, name }) => providers.includes(provider)
            ? <Typography key={provider}>{`${name}: linked`}</Typography>
            : <ProviderButton key={provider} provider={provider} disabled={pending} onClick={() => add(provider)} />)}
        <FormError message={error} />
    </div>;
}
