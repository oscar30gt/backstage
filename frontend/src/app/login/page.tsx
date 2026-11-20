"use client";

import "./page.css";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { SlideStage } from "@/components/animation";
import { type UserRes } from "@/lib/api/types";
import { type AuthUser } from "@/lib/supabase/authentication";

import logo from "../../assets/logo/logo.png";
import { DoneStep } from "./_components/DoneStep";
import { LogInStep } from "./_components/LogInStep";
import { SignUpGenresStep } from "./_components/sign-up-genres-step/SignUpGenresStep";
import { SignUpCredentialsStep } from "./_components/SignUpCredentialsStep";
import { SignUpProfileStep } from "./_components/SignUpProfileStep";
import { Typewriter } from "./_components/typewriter/Typewriter";
import { WelcomeStep } from "./_components/WelcomeStep";
import { useProviderReturn } from "./_hooks/useProviderReturn";
import { useStepTransition } from "./_hooks/useStepTransition";
import { displayName, EMPTY_PROFILE, firstName, type ProfileForm, type Step, StepUrl } from "./_utils/flow";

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
 * The screen is kept in the URL (`/login?page=signup`, see `StepUrl`), so reloading stays on it
 * and the browser's buttons move between screens. Only the screens that make sense at that
 * point can be reached that way (see `canShow`): e.g. not the sign up screens once logged in.
 * Reloading on profile or genres goes on with signing up (genres goes back to profile, as the
 * username typed is lost).
 *
 * The page keeps the profile being filled in and decides which screen to show. Each screen
 * (see `_components/`) handles its own form, validation and requests. Moving between screens
 * slides the old items out and unwrites the title before the new ones come in.
 */
export default function Page() {

    const router = useRouter();
    const [form, setForm] = useState<ProfileForm>(EMPTY_PROFILE);
    const update = (patch: Partial<ProfileForm>) => setForm((current) => ({ ...current, ...patch }));

    // Greeting of the last screen, depends on how the user got there
    const [doneTitle, setDoneTitle] = useState("");
    // Why coming back from Google or Spotify failed, shown on the screen it started on
    const [externalError, setExternalError] = useState("");
    // How far the user is, to know which screens make sense
    const [stage, setStage] = useState<"visitor" | "signing-up" | "finished">("visitor");

    const titleOf = (step: Step) => {
        switch (step) {
            case "welcome": return "Never miss a show again";
            case "login": return "Welcome back";
            case "signup": return "This won't take long";
            case "profile": return "How should we call you?";
            case "genres": return `Top genres, ${firstName(displayName(form))}?`;
            case "done": return doneTitle;
        }
    };

    // Starts empty: the first screen depends on how the page was opened, see useProviderReturn below
    const { step, phase, title, goTo, start } = useStepTransition<Step>(null, titleOf);

    // Screen shown or coming in, the one the URL has
    const current = useRef<Step>(null);

    /**
     * Moves to `next` with the transition, as a new history entry. With `replace` it takes the
     * place of the current one instead, for screens there's no going back from.
     */
    const open = (next: Step, replace = false) => {
        current.current = next;
        goTo(next);
        if (replace) StepUrl.replace(next);
        else StepUrl.push(next);
    };

    /** Shows the first screen straight away, see `start` in `useStepTransition`. */
    const begin = (first: Step, animate = true) => {
        current.current = first;
        start(first, animate);
        StepUrl.replace(first);
    };

    /** Whether `step` can be shown now, e.g. coming to it with the browser's buttons. */
    const canShow = (step: Step) => {
        switch (step) {
            case "welcome":
            case "login":
            case "signup": return stage === "visitor";
            case "profile": return stage === "signing-up";
            case "genres": return stage === "signing-up" && !!form.username;
            case "done": return !!doneTitle;
        }
    };

    // The browser's back and forward buttons: on to the screen in the URL if it can be shown,
    // otherwise the URL goes back to the current one
    const browse = useEffectEvent(() => {
        if (!current.current) return;
        const requested = StepUrl.read();
        if (requested && canShow(requested)) {
            if (requested === current.current) return;
            current.current = requested;
            goTo(requested);
        } else {
            StepUrl.replace(current.current);
        }
    });
    useEffect(() => {
        const onPopState = () => browse();
        window.addEventListener("popstate", onPopState);
        return () => window.removeEventListener("popstate", onPopState);
    }, []);

    /**
     * Shows the screen after logging in: the greeting if the account has a profile,
     * or the profile screens if not (prefilled with the provider's name and picture, if any).
     */
    const continueWith = (user: AuthUser, profile: UserRes | null, show: (step: Step) => void) => {
        if (profile) {
            const name = firstName(profile.name);
            setDoneTitle(name ? `Good to see you again, ${name}` : "Good to see you again");
            setStage("finished");
            show("done");
            return;
        }
        update({ name: user.name ?? "", avatarUrl: user.picture });
        setStage("signing-up");
        show("profile");
    };

    useProviderReturn({
        // First screen: shown straight away, without the exit animation of a blank screen.
        // After a reload, the one in the URL if it's one a visitor can see
        onVisit: () => {
            const requested = StepUrl.read();
            begin(requested === "login" || requested === "signup" ? requested : "welcome");
        },
        onAuthenticated: () => router.replace("/"),
        onLoggedIn: (user, profile) => continueWith(user, profile, begin),
        onError: (message, from) => {
            setExternalError(message);
            // Back where it started: no entrance, as if it never left
            begin(from, false);
        },
        resumeSignUp: () => {
            const requested = StepUrl.read();
            return requested === "profile" || requested === "genres";
        },
    });

    function renderStep() {
        switch (step) {
            case "welcome":
                return (
                    <WelcomeStep
                        onLogIn={() => open("login")}
                        onSignUp={() => open("signup")}
                    />
                );

            case "login":
                return <LogInStep onLoggedIn={(user, profile) => continueWith(user, profile, (next) => open(next, true))} externalError={externalError} />;

            case "signup":
                return (
                    <SignUpCredentialsStep
                        externalError={externalError}
                        onSignedUp={() => {
                            setStage("signing-up");
                            open("profile", true);
                        }}
                        onNeedsConfirmation={() => {
                            setDoneTitle("Check your inbox to confirm your email");
                            open("done");
                        }}
                    />
                );

            case "profile":
                return <SignUpProfileStep form={form} update={update} onNext={() => open("genres")} />;

            case "genres":
                return (
                    <SignUpGenresStep form={form} update={update} onCreated={(profile) => {
                        setDoneTitle(`Welcome, ${firstName(profile.name)}`);
                        setStage("finished");
                        open("done", true);
                    }} />
                );

            case "done":
                return <DoneStep />;
        }
    }

    return (
        <div id="login-page">
            <main>
                <Link href="/" className="home-link">
                    <Image src={logo} alt="Backstage home" width={388} height={75} priority />
                </Link>
                <Typewriter text={title} animate={phase !== "still"} />

                {/* A new key per step remounts the stage, so its items slide in again */}
                {step && <SlideStage key={step} phase={phase}>
                    {renderStep()}
                </SlideStage>}
            </main>
        </div>
    );
}
