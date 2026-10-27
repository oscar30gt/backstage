'use client';

import { MouseEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import logo from "../../assets/logo.png";
import { SlideStage } from "../../components/animation/slideStage";
import { authentication } from "../../lib/authentication";
import { AccountState } from "../../lib/account";
import { Typewriter } from "./components/typewriter";
import { useStepTransition } from "./hooks/useStepTransition";
import { useResumeAccount } from "./hooks/useResumeAccount";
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
 * - Log in: welcome → login → done.
 * - Sign up: welcome → credentials (creates the account) → profile → genres (creates the profile) → done.
 * - Google or Spotify (from login or credentials): the provider's page, then back here to
 *   done if the account has a profile, or to profile → genres → done if it doesn't.
 *
 * A normal visit always opens on welcome. Coming back from Google, Spotify or a confirmation
 * email opens straight on done or on the profile screens. Logging in to an account without a
 * profile (e.g. someone who left after the first sign up screen) also leads to the profile
 * screens. Leaving them through the logo logs out.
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
    // Why coming back from Google or Spotify failed, shown on the login screen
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

    // Starts empty: the first screen depends on the account, see useResumeAccount below
    const { step, phase, title, goTo, start } = useStepTransition<Step>(null, titleOf);

    /**
     * Shows the screen for a logged in account: the greeting if it has a profile,
     * or the profile screens if not (prefilled with the provider's name, if any).
     */
    const continueAs = (state: Exclude<AccountState, { status: "anonymous" }>, show: (step: Step) => void) => {
        if (state.status === "complete") {
            const name = firstName(state.profile.name);
            setDoneTitle(name ? `Good to see you again, ${name}` : "Good to see you again");
            show("done");
            return;
        }
        update({ name: state.user.name ?? "" });
        show("signup-profile");
    };

    useResumeAccount({
        // First screen: shown straight away, without the exit animation of a blank screen
        onReady: (state) => state.status === "anonymous" ? start("welcome") : continueAs(state, start),
        onError: (message) => {
            setExternalError(message);
            start("login");
        },
    });

    // Logged in, but the profile isn't created yet
    const incomplete = step === "signup-profile" || step === "signup-genres";

    /** Leaving through the logo with an unfinished profile logs out, so it starts over next time. */
    async function goHome(e: MouseEvent) {
        if (!incomplete) return;
        e.preventDefault();
        await authentication.logOut();
        router.push("/");
    }

    function renderStep() {
        switch (step) {
            case "welcome":
                return <WelcomeStep
                    onLogIn={() => goTo("login")}
                    onSignUp={() => goTo("signup-credentials")}
                />;

            case "login":
                return <LogInStep onLoggedIn={(state) => continueAs(state, goTo)} externalError={externalError} />;

            case "signup-credentials":
                return <SignUpCredentialsStep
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
        <Link href="/" className="home-link" onClick={goHome}>
            <Image src={logo} alt="Backstage home" width={388} height={75} priority />
        </Link>
        <Typewriter text={title} />

        {/* A new key per step remounts the stage, so its items slide in again */}
        {step && (
            <SlideStage key={step} phase={phase}>
                {renderStep()}
            </SlideStage>
        )}
    </main>;
}
