import { SubmitEvent, useState } from "react";
import { CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { Button } from "../../../../../components/buttons/button";
import { FormError } from "../../../../../components/forms/formError";
import { Textfield } from "../../../../../components/forms/textfield";
import { Notification } from "../../../../../components/notification/notification";
import { Authentication, AuthenticationError } from "../../../../../lib/supabase/authentication";

/** Codes of the provider's errors about the password itself, the only ones shown. */
const PASSWORD_ERRORS = ["weak_password", "same_password"];

/**
 * Set Password page of the settings, opened from Account: changes the password, or sets one on
 * an account that only logged in with Google or Spotify. Only errors about the password are
 * shown; if it fails for anything else, the form just stays as it is.
 */
export function PasswordSettings() {

    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [saved, setSaved] = useState(false);

    async function submit(e: SubmitEvent) {
        e.preventDefault();
        setError("");

        if (password.length < Authentication.MIN_PASSWORD_LENGTH) {
            return setError(`Password must be at least ${Authentication.MIN_PASSWORD_LENGTH} characters`);
        }
        if (password !== confirmPassword) return setError("Passwords don't match");

        setSaving(true);
        try {
            await Authentication.updateCredentials({ password });
            setPassword("");
            setConfirmPassword("");
            setSaved(true);
        } catch (e) {
            if (e instanceof AuthenticationError && PASSWORD_ERRORS.includes(e.code ?? "")) setError(e.message);
        } finally {
            setSaving(false);
        }
    }

    return <div className="settings-page">
        {saved && <Notification label="Password changed" icon={CheckmarkCircle02Icon} onClose={() => setSaved(false)} />}
        <section>
            <form onSubmit={submit}>
                <Textfield label="New password" type="password" value={password} onChange={setPassword} />
                <Textfield label="Repeat new password" type="password" value={confirmPassword} onChange={setConfirmPassword} />
                <FormError message={error} />
                <Button label={saving ? "Saving..." : "Save"} type="submit" size="small" disabled={saving} />
            </form>
        </section>
    </div>;
}
