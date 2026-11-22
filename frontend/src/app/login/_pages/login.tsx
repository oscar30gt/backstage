import { type SubmitEvent, useState } from "react";

import { SlideItem } from "@/components/animation";
import { Button, ProviderButton } from "@/components/buttons";
import { FormError, Textfield } from "@/components/forms";
import { BottomActions } from "@/components/layout";
import { useProviderLogIn } from "@/hooks/useProviderLogIn";
import { Account } from "@/lib/account";
import { type UserRes } from "@/lib/api/types";
import { errorMessage } from "@/lib/errors";
import { Format } from "@/lib/format";
import { Authentication } from "@/lib/supabase/authentication";

import { type ProfileFormProps, useOpen } from "../flow";

/** Greeting of the last screen for someone who logged in with a profile. */
export function greetingOf(profile: UserRes) {
    const name = Format.firstName(profile.name);
    return name ? `Good to see you again, ${name}` : "Good to see you again";
}

/**
 * Props for the `LogInPage` component.
 */
export interface LogInPageProps extends Pick<ProfileFormProps, "update"> {

    /**
     * Error from a failed log in with Google or Spotify, shown under the form.
     */
    externalError?: string;
}

/**
 * "Welcome back": email and password, then logs in and goes to the last screen. An account
 * without a profile (someone who left halfway through signing up) goes on to the profile
 * screens instead. Google and Spotify are offered below, they come back to the page, which
 * takes it from there.
 */
export function LogInPage({ externalError, update }: LogInPageProps) {

    const open = useOpen();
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
            const profile = await Account.load();
            if (profile) return open("done", { replace: true, title: greetingOf(profile) });
            update({ name: user.name ?? "", avatarUrl: user.picture });
            open("profile", { replace: true });
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setLoading(false);
        }
    }

    return (
        <form onSubmit={submit}>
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
                    <Button label={loading ? "Logging in..." : "Next"} type="submit" fill disabled={loading || !email || !password} />
                </SlideItem>
            </BottomActions>
        </form>
    );
}
