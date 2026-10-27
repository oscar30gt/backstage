import { SubmitEvent, useState } from "react";
import { Button } from "../../../components/button";
import { Textfield } from "../../../components/forms/textfield";
import { FormError } from "../../../components/forms/formError";
import { BottomActions } from "../../../components/layout/bottomActions";
import { SlideItem } from "../../../components/animation/slideItem";
import { ProviderButton } from "../../../components/providerButton";
import { authentication } from "../../../lib/authentication";
import { AccountState, getAccountState } from "../../../lib/account";
import { useProviderLogIn } from "../hooks/useProviderLogIn";
import { errorMessage } from "../flow";

/** Props of {@link LogInStep}. */
export interface LogInStepProps {
    /**
     * Called after logging in with email and password, with whether the account already has
     * a profile or left before creating it.
     */
    onLoggedIn: (state: Exclude<AccountState, { status: "anonymous" }>) => void;
    /** Error from a failed log in with Google or Spotify, shown under the form. */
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
    const provider = useProviderLogIn(externalError);

    async function submit(e: SubmitEvent) {
        e.preventDefault();
        setLoading(true);
        setError("");

        try {
            const user = await authentication.logIn({ provider: "password", email, password });
            const state = await getAccountState(user);
            // Only anonymous if the session was rejected right after logging in
            if (state.status === "anonymous") throw new Error("Couldn't start the session, try again");
            onLoggedIn(state);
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
                    disabled={loading || !email || !password}
                />
            </SlideItem>
        </BottomActions>
    </form>;
}
