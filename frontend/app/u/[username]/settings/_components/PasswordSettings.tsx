import { CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { type SubmitEvent, useState } from "react";

import { Button, ProviderButton } from "@/components/buttons";
import { FormError, Textfield } from "@/components/forms";
import { Notification } from "@/components/notification";
import { Skeleton } from "@/components/skeleton";
import { Typography } from "@/components/typography";
import { Authentication, AuthenticationError, type OAuthProvider } from "@/lib/supabase/authentication";

import { useAuthUser } from "../_hooks/useAuthUser";

/**
 * Codes of the provider's errors shown: about the password itself, or confirming it's them.
 */
const SHOWN_ERRORS = [
    "weak_password",
    "same_password",
    "invalid_credentials",
    "reauthentication_needed",
    "over_request_rate_limit",
];

/** External accounts the user can confirm it's them with, if linked to theirs. */
const PROVIDERS: OAuthProvider[] = ["google", "spotify"];

/**
 * Props for the `PasswordSettings` component.
 */
export interface PasswordSettingsProps {

    /**
     * Error from coming back to this page from Google or Spotify, e.g. another account was
     * picked there. Shown until the user tries again.
     */
    returnError: string;
}

/**
 * Set Password page of the settings, opened from Account: changes the password, or sets one on
 * an account that only logged in with Google or Spotify. The user must confirm it's them first
 * (see `Authentication.reauthenticate`): with the current password, typed in the same form, or
 * with a Google or Spotify account linked to theirs, which goes to the provider's page and
 * back here. Once confirmed, it isn't asked again for a few minutes.
 *
 * Only errors about the password or confirming it's them are shown; if it fails for anything
 * else, the form just stays as it is.
 */
export function PasswordSettings({ returnError }: PasswordSettingsProps) {

    const user = useAuthUser();
    const [currentPassword, setCurrentPassword] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [saving, setSaving] = useState(false);
    const [leaving, setLeaving] = useState(false);
    const [error, setError] = useState("");
    const [saved, setSaved] = useState(false);
    // The error from coming back only shows until the user tries again
    const [tried, setTried] = useState(false);

    if (!user) return (
        <div className="settings-page">
            <section aria-busy="true" aria-label="Loading">
                <Skeleton textfield />
                <Skeleton textfield />
            </section>
        </div>
    );

    // Read on each render, so it asks again once it's been too long
    const confirmed = Authentication.isReauthenticated(user);
    const hasPassword = user.providers.includes("email");
    const linked = PROVIDERS.filter((provider) => user.providers.includes(provider));
    // Without a password to type, a new one can only be set once confirmed with Google or Spotify
    const canSubmit = confirmed || hasPassword;

    async function submit(e: SubmitEvent) {
        e.preventDefault();
        setTried(true);
        setError("");

        if (!confirmed && !currentPassword) return setError("Enter your current password");
        if (password.length < Authentication.MIN_PASSWORD_LENGTH) {
            return setError(`Password must be at least ${Authentication.MIN_PASSWORD_LENGTH} characters`);
        }
        if (password !== confirmPassword) return setError("Passwords don't match");

        setSaving(true);
        try {
            // Asked again now: it may have run out since the page showed
            if (!Authentication.isReauthenticated(user)) {
                await Authentication.reauthenticate({ provider: "password", password: currentPassword });
            }
            await Authentication.updateCredentials({ password });
            setCurrentPassword("");
            setPassword("");
            setConfirmPassword("");
            setSaved(true);
        } catch (e) {
            if (e instanceof AuthenticationError && SHOWN_ERRORS.includes(e.code ?? "")) setError(e.message);
        } finally {
            setSaving(false);
        }
    }

    /** Leaves for the provider's page, coming back to this one. If it can't, the buttons work again. */
    async function confirmWith(provider: OAuthProvider) {
        setTried(true);
        setError("");
        setLeaving(true);
        try {
            await Authentication.reauthenticate({ provider }, { redirectTo: window.location.href });
        } catch {
            setLeaving(false);
        }
    }

    const busy = saving || leaving;

    return (
        <div className="settings-page">
            {saved && <Notification label="Password changed" icon={CheckmarkCircle02Icon} onClose={() => setSaved(false)} />}
            <section>
                <form onSubmit={submit}>
                    {!confirmed && hasPassword && <Textfield label="Current password" type="password" value={currentPassword} onChange={setCurrentPassword} />}
                    {canSubmit && <>
                        <Textfield label="New password" type="password" value={password} onChange={setPassword} />
                        <Textfield label="Repeat new password" type="password" value={confirmPassword} onChange={setConfirmPassword} />
                    </>}
                    <FormError message={error || (tried ? "" : returnError)} />
                    {canSubmit && <Button label={saving ? "Saving..." : "Save"} type="submit" size="small" disabled={busy} />}
                </form>
            </section>
            {!confirmed && linked.length > 0 && <section>
                <Typography variant="caption">
                    {hasPassword
                        ? "Or confirm it's you with an account linked to yours:"
                        : "Confirm it's you with an account linked to yours before setting a password:"}
                </Typography>
                {linked.map((provider) => <ProviderButton key={provider} provider={provider} disabled={busy} onClick={() => confirmWith(provider)} />)}
            </section>}
        </div>
    );
}
