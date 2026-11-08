import { useState } from "react";
import { ProviderButton } from "../../../../../components/buttons/providerButton";
import { Typography } from "../../../../../components/typography/typography";
import { Authentication, OAuthProvider } from "../../../../../lib/supabase/authentication";

// ---- Login options ----

/**
 * Props of `LoginOptions`.
 */
interface LoginOptionsProps {

    /**
     * Ways the account can already log in with, see `AuthUser.providers`.
     */
    providers: string[];
}

/** External accounts that can be added, with the name shown once linked. */
const OPTIONS: { provider: OAuthProvider; name: string }[] = [
    { provider: "google", name: "Google" },
    { provider: "spotify", name: "Spotify" },
];

/**
 * Lets the logged in account also log in with Google or Spotify. Linking goes through the
 * provider's page and comes back to this page, which finishes it on load. If it can't leave
 * for the provider, the buttons can be pressed again.
 */
function LoginOptions({ providers }: LoginOptionsProps) {

    const [pending, setPending] = useState(false);

    async function add(provider: OAuthProvider) {
        setPending(true);
        try {
            // Leaves for the provider's page when it works
            await Authentication.addLoginMethod({ provider });
        } catch {
            setPending(false);
        }
    }

    return <>
        {OPTIONS.map(({ provider, name }) => providers.includes(provider)
            ? <Typography key={provider}>{`${name}: linked`}</Typography>
            : <ProviderButton key={provider} provider={provider} disabled={pending} onClick={() => add(provider)} />)}
    </>;
}

// ---- Linked accounts settings ----

/**
 * Props of `LinkedAccountsSettings`.
 */
export interface LinkedAccountsSettingsProps {

    /**
     * Ways the account can already log in with, see `AuthUser.providers`.
     */
    providers: string[];
}

/**
 * Linked Accounts page of the settings, opened from Account: the external accounts the user
 * can also log in with.
 */
export function LinkedAccountsSettings({ providers }: LinkedAccountsSettingsProps) {

    return <div className="settings-page">
        <section>
            <Typography variant="caption">Log in to this account with Google or Spotify too.</Typography>
            <LoginOptions providers={providers} />
        </section>
    </div>;
}
