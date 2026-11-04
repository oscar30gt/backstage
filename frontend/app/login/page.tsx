'use client';

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import logo from "../../assets/logo/logo.png";
import { SlideStage } from "../../components/animation/slideStage";
import { AuthUser } from "../../lib/supabase/authentication";
import type { UserRes } from "../../lib/api/types";
import { Typewriter } from "./components/typewriter";
import { useStepTransition } from "./hooks/useStepTransition";
import { useProviderReturn } from "./hooks/useProviderReturn";
import { displayName, EMPTY_PROFILE, firstName, ProfileForm, Step } from "./flow";
import { WelcomeStep } from "./steps/welcomeStep";
import { LogInStep } from "./steps/logInStep";
import { SignUpCredentialsStep } from "./steps/signUpCredentialsStep";
import { SignUpProfileStep } from "./steps/signUpProfileStep";
import { SignUpGenresStep } from "./steps/signUpGenresStep";
import { DoneStep } from "./steps/doneStep";
import "./page.css";

/**
 * Login and sign up flow, one screen at a time:
 * - Log in: welcome → login → done. An account without a profile (someone who left halfway
 *   through signing up) goes on to profile → genres → done instead.
 * - Sign up: welcome → credentials (creates the account) → profile → genres (creates the profile) → done.
 * - Google or Spotify (from login or credentials): the provider's page, then back here, on to
 *   the same screens as above. Only credentials creates accounts: if the log in from login just
 *   created one, it's deleted and fails with "no account". From credentials, an account that
 *   already existed fails with "already in use" (and the session is closed): it must log in.
 *   If it fails (cancelled, email already taken, no account...), back to the screen it started
 *   on, with the error and without animations, as if it never left.
 *
 * A normal visit opens on welcome, or goes to the home page if already logged in with a profile.
 * A session without a profile is closed there (see `Account.current`): only logging in here
 * again leads to the profile screens. After logging in (email and password, or coming back
 * from Google, Spotify or a confirmation email) it asks `/me` for the profile: with one it ends
 * on done, without one (`/me` gave 404) it asks for it in the profile and genres screens.
 *
 * The page keeps the profile being filled in and decides which screen to show. Each screen
 * (see `steps/`) handles its own form, validation and requests. Moving between screens
 * slides the old items out and unwrites the title before the new ones come in.
 */
export default function LoginPage() {
    const router = useRouter();
    const [form, setForm] = useState<ProfileForm>(EMPTY_PROFILE);
    const update = (patch: Partial<ProfileForm>) => setForm((current) => ({ ...current, ...patch }));

    // Greeting of the last screen, depends on how the user got there
    const [doneTitle, setDoneTitle] = useState("");
    // Why coming back from Google or Spotify failed, shown on the screen it started on
    const [externalError, setExternalError] = useState("");

    const titleOf = (step: Step) => {
        switch (step) {
            case "welcome": return "Never miss a show again";
            case "login": return "Welcome back";
            case "signup-credentials": return "This won't take long";
            case "signup-profile": return "How should we call you?";
            case "signup-genres": return `Top genres, ${firstName(displayName(form))}?`;
            case "done": return doneTitle;
        }
    };

    // Starts empty: the first screen depends on how the page was opened, see useProviderReturn below
    const { step, phase, title, goTo, start } = useStepTransition<Step>(null, titleOf);

    /**
     * Shows the screen after logging in: the greeting if the account has a profile,
     * or the profile screens if not (prefilled with the provider's name and picture, if any).
     */
    const continueWith = (user: AuthUser, profile: UserRes | null, show: (step: Step) => void) => {
        if (profile) {
            const name = firstName(profile.name);
            setDoneTitle(name ? `Good to see you again, ${name}` : "Good to see you again");
            show("done");
            return;
        }
        update({ name: user.name ?? "", avatarUrl: user.picture });
        show("signup-profile");
    };

    useProviderReturn({
        // First screen: shown straight away, without the exit animation of a blank screen
        onVisit: () => start("welcome"),
        onAuthenticated: () => router.replace("/"),
        onLoggedIn: (user, profile) => continueWith(user, profile, start),
        onError: (message, from) => {
            setExternalError(message);
            // Back where it started: no entrance, as if it never left
            start(from, false);
        },
    });

    function renderStep() {
        switch (step) {
            case "welcome":
                return <WelcomeStep
                    onLogIn={() => goTo("login")}
                    onSignUp={() => goTo("signup-credentials")}
                />;

            case "login":
                return <LogInStep onLoggedIn={(user, profile) => continueWith(user, profile, goTo)} externalError={externalError} />;

            case "signup-credentials":
                return <SignUpCredentialsStep
                    externalError={externalError}
                    onSignedUp={() => goTo("signup-profile")}
                    onNeedsConfirmation={() => {
                        setDoneTitle("Check your inbox to confirm your email");
                        goTo("done");
                    }}
                />;

            case "signup-profile":
                return <SignUpProfileStep form={form} update={update} onNext={() => goTo("signup-genres")} />;

            case "signup-genres":
                return <SignUpGenresStep form={form} update={update} onCreated={(profile) => {
                    setDoneTitle(`Welcome, ${firstName(profile.name)}`);
                    goTo("done");
                }} />;

            case "done":
                return <DoneStep />;
        }
    }

    return <main id="login-form">
        <Link href="/" className="home-link">
            <Image src={logo} alt="Backstage home" width={388} height={75} priority />
        </Link>
        <Typewriter text={title} animate={phase !== "still"} />

        {/* A new key per step remounts the stage, so its items slide in again */}
        {step && (
            <SlideStage key={step} phase={phase}>
                {renderStep()}
            </SlideStage>
        )}
    </main>;
}
