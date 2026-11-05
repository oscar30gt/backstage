import { SubmitEvent, useState } from "react";
import { Button } from "../../../../../components/buttons/button";
import { Textfield } from "../../../../../components/forms/textfield";
import { FormError } from "../../../../../components/forms/formError";
import { Typography } from "../../../../../components/typography";
import { Authentication, CredentialChanges } from "../../../../../lib/supabase/authentication";
import { errorMessage } from "../../../../login/flow";

/** Props of `CredentialsForm`. */
export interface CredentialsFormProps {
    /** Current email of the account, prefilled in the form. */
    email: string | null;
}

/**
 * Changes the email and/or password of the logged in account. Only what was changed is sent:
 * an unchanged email and an empty password are left as they are.
 */
export function CredentialsForm({ email: currentEmail }: CredentialsFormProps) {
    const [email, setEmail] = useState(currentEmail ?? "");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    // Shown after saving
    const [notice, setNotice] = useState("");

    async function submit(e: SubmitEvent) {
        e.preventDefault();
        setError("");
        setNotice("");

        const changes: CredentialChanges = {};
        if (email.trim() && email.trim() !== currentEmail) changes.email = email.trim();
        if (password) {
            if (password.length < Authentication.MIN_PASSWORD_LENGTH) {
                return setError(`Password must be at least ${Authentication.MIN_PASSWORD_LENGTH} characters`);
            }
            if (password !== confirmPassword) return setError("Passwords don't match");
            changes.password = password;
        }
        if (!changes.email && !changes.password) return setError("Nothing to change");

        setLoading(true);
        try {
            const { emailPending } = await Authentication.updateCredentials(changes);
            setPassword("");
            setConfirmPassword("");
            setNotice(emailPending ? `Saved. Open the link sent to ${changes.email} to confirm it` : "Saved");
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setLoading(false);
        }
    }

    return <form onSubmit={submit}>
        <Textfield label="Email" type="email" value={email} onChange={setEmail} />
        <Textfield label="New password" type="password" value={password} onChange={setPassword} />
        <Textfield label="Repeat new password" type="password" value={confirmPassword} onChange={setConfirmPassword} />
        <FormError message={error} />
        {notice && <Typography>{notice}</Typography>}
        <Button label={loading ? "Saving..." : "Save"} type="submit" size="medium" disabled={loading} />
    </form>;
}
