import { SubmitEvent, useState } from "react";
import { SlideItem } from "../../../components/animation/slideItem";
import { Button } from "../../../components/buttons/button";
import { ProviderButton } from "../../../components/buttons/providerButton";
import { FormError } from "../../../components/forms/formError";
import { Textfield } from "../../../components/forms/textfield";
import { BottomActions } from "../../../components/layout/bottomActions";
import { errorMessage } from "../../../lib/errors";
import { Authentication } from "../../../lib/supabase/authentication";
import { useProviderLogIn } from "../_hooks/useProviderLogIn";

/**
 * Props of `SignUpCredentialsStep`.
 */
export interface SignUpCredentialsStepProps {

    /**
     * Called once the account is created and the user is logged in with it.
     */
    onSignedUp: () => void;

    /**
     * Called once the account is created, if the email must be confirmed before logging in.
     */
    onNeedsConfirmation: () => void;

    /**
     * Error from a failed sign up with Google or Spotify, shown under the form.
     */
    externalError?: string;
}

/**
 * First sign up screen: email, password and its confirmation. Creates the account and logs in
 * right away; the profile is asked for in the next screens.
 * Google and Spotify are offered below, they come back to the page, which takes it from there.
 */
export function SignUpCredentialsStep({ onSignedUp, onNeedsConfirmation, externalError }: SignUpCredentialsStepProps) {

    // Only needed here, so they aren't shared with the rest of the flow
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const provider = useProviderLogIn("signup", externalError);

    async function submit(e: SubmitEvent) {
        e.preventDefault();
        if (password.length < Authentication.MIN_PASSWORD_LENGTH) {
            setError(`Password must be at least ${Authentication.MIN_PASSWORD_LENGTH} characters`);
            return;
        }
        if (password !== confirmPassword) {
            setError("Passwords don't match");
            return;
        }

        setLoading(true);
        setError("");
        try {
            const { needsConfirmation } = await Authentication.signUp(email, password);
            if (needsConfirmation) onNeedsConfirmation();
            else onSignedUp();
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setLoading(false);
        }
    }

    return <form onSubmit={submit}>
        <SlideItem index={0}>
            <Textfield type="email" label="Email" placeholder="mail@example.com" value={email} onChange={setEmail} />
        </SlideItem>
        <SlideItem index={1}>
            <Textfield type="password" label="Password" placeholder="password" value={password} onChange={setPassword} />
        </SlideItem>
        <SlideItem index={2}>
            <Textfield type="password" label="Confirm password" placeholder="confirm password" value={confirmPassword} onChange={setConfirmPassword} />
        </SlideItem>
        <div className="providers">
            <SlideItem index={3}>
                <ProviderButton provider="google" disabled={provider.pending} onClick={() => provider.logInWith("google")} />
            </SlideItem>
            <SlideItem index={4}>
                <ProviderButton provider="spotify" disabled={provider.pending} onClick={() => provider.logInWith("spotify")} />
            </SlideItem>
        </div>
        <FormError message={error || provider.error} />

        <BottomActions>
            <SlideItem index={5}>
                <Button
                    label={loading ? "Creating account..." : "Next"}
                    type="submit"
                    fill
                    disabled={loading || !email || !password || !confirmPassword}
                />
            </SlideItem>
        </BottomActions>
    </form>;
}
