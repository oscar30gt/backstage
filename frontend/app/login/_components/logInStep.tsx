import { SubmitEvent, useState } from "react";
import { SlideItem } from "../../../components/animation/slideItem";
import { Button } from "../../../components/buttons/button";
import { ProviderButton } from "../../../components/buttons/providerButton";
import { FormError } from "../../../components/forms/formError";
import { Textfield } from "../../../components/forms/textfield";
import { BottomActions } from "../../../components/layout/bottomActions";
import { Account } from "../../../lib/account";
import type { UserRes } from "../../../lib/api/types";
import { errorMessage } from "../../../lib/errors";
import { Authentication, AuthUser } from "../../../lib/supabase/authentication";
import { useProviderLogIn } from "../_hooks/useProviderLogIn";

/**
 * Props of `LogInStep`.
 */
export interface LogInStepProps {

    /**
     * Called after logging in with email and password. `profile` is `null` when the account
     * has none yet (`/me` gave 404), e.g. someone who left after the first sign up screen.
     */
    onLoggedIn: (user: AuthUser, profile: UserRes | null) => void;

    /**
     * Error from a failed log in with Google or Spotify, shown under the form.
     */
    externalError?: string;
}

/**
 * "Welcome back": email and password, then logs in. Google and Spotify are offered below,
 * they come back to the page, which takes it from there.
 */
export function LogInStep({ onLoggedIn, externalError }: LogInStepProps) {

    // Only needed here, so they aren't shared with the rest of the flow
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const provider = useProviderLogIn("login", externalError);

    async function submit(e: SubmitEvent) {
        e.preventDefault();
        setLoading(true);
        setError("");

        try {
            const user = await Authentication.logIn({ provider: "password", email, password });
            onLoggedIn(user, await Account.load());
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
        <div className="providers">
            <SlideItem index={2}>
                <ProviderButton provider="google" disabled={provider.pending} onClick={() => provider.logInWith("google")} />
            </SlideItem>
            <SlideItem index={3}>
                <ProviderButton provider="spotify" disabled={provider.pending} onClick={() => provider.logInWith("spotify")} />
            </SlideItem>
        </div>
        <FormError message={error || provider.error} />

        <BottomActions>
            <SlideItem index={4}>
                <Button
                    label={loading ? "Logging in..." : "Next"}
                    type="submit"
                    fill
                    disabled={loading || !email || !password}
                />
            </SlideItem>
        </BottomActions>
    </form>;
}
