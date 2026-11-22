"use client";

import "./page.css";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { SlideStage } from "@/components/animation";
import { Account } from "@/lib/account";
import { type SignUpBody } from "@/lib/api/types";
import { Format } from "@/lib/format";

import logo from "../../assets/logo/logo.png";
import { DonePage } from "./_pages/done";
import { GenresPage } from "./_pages/genres";
import { greetingOf, LogInPage } from "./_pages/login";
import { ProfilePage } from "./_pages/profile";
import { SignUpPage } from "./_pages/signup";
import { StartPage } from "./_pages/start";
import { OpenContext, requestedStep, useSteps } from "./flow";
import { Typewriter } from "./typewriter";

/** Starting value of the profile filled in after creating the account. */
const EMPTY_PROFILE: SignUpBody = { username: "", name: "", genres: [], avatarUrl: null };

/**
 * Login and sign up flow, one screen at a time (see `useSteps`):
 * - Log in: start → login → done. An account without a profile (someone who left halfway
 *   through signing up) goes on to profile → genres → done instead.
 * - Sign up: start → signup (creates the account) → profile → genres (creates the profile) → done.
 * - Google or Spotify (from login or signup): the provider's page, then back here, on to the
 *   same screens as above (see `Account.finishProviderLogIn`). If it fails (cancelled, email
 *   already taken, no account...), back to the screen it started on, with the error and without
 *   animations, as if it never left.
 *
 * A normal visit opens on start, or goes to the home page if already logged in with a profile.
 * A session without a profile is closed there (see `Account.current`): only logging in here
 * again leads to the profile screens.
 *
 * The screen is kept in the URL, so reloading stays on it and the browser's buttons move
 * between screens, not back to the ones there's no going back to (e.g. the log in form once
 * logged in). Reloading on profile or genres goes on with signing up (genres goes back to
 * profile, as the username typed is lost).
 *
 * The page keeps the profile being signed up, so it survives moving between screens. Each
 * screen (see `_pages/`) handles its own fields, validation and requests, and moves on with
 * `useOpen`.
 */
export default function Page() {

    const router = useRouter();
    const [form, setForm] = useState(EMPTY_PROFILE);
    // Why coming back from Google or Spotify failed, shown on the screen it started on
    const [externalError, setExternalError] = useState("");

    const update = (patch: Partial<SignUpBody>) => setForm((current) => ({ ...current, ...patch }));

    const { step, phase, title, open, begin } = useSteps({
        start: "Never miss a show again",
        login: "Welcome back",
        signup: "This won't take long",
        profile: "How should we call you?",
        genres: `Top genres, ${Format.firstName(form.name.trim() || form.username)}?`,
        // Each way there gives its own greeting
        done: "You're all set",
    });

    // The first screen depends on how the page was opened. Only once per page load, even if
    // React runs the effect twice (Strict Mode)
    const started = useRef(false);
    useEffect(() => {
        if (started.current) return;
        started.current = true;

        const requested = requestedStep();
        Account.finishProviderLogIn({ resumeSignUp: requested === "profile" || requested === "genres" }).then((result) => {
            switch (result.kind) {
                // After a reload, the screen in the URL if it's one a visitor can see
                case "visit": return begin(requested === "login" || requested === "signup" ? requested : "start");
                case "authenticated": return router.replace("/");
                case "logged-in":
                    if (result.profile) return begin("done", { title: greetingOf(result.profile) });
                    // Without a profile, on with signing up, with the provider's name and picture
                    update({ name: result.user.name ?? "", avatarUrl: result.user.picture });
                    return begin("profile");
                case "error":
                    setExternalError(result.message);
                    // Back where it started: no entrance, as if it never left
                    return begin(result.intent, { animate: false });
            }
        });
    }, []);

    return (
        <div id="login-page">
            <main>
                <Link href="/" className="home-link">
                    <Image src={logo} alt="Backstage home" width={388} height={75} priority />
                </Link>

                <Typewriter text={title} animate={phase !== "still"} />

                {/* A new key per screen remounts the stage, so its items slide in again */}
                {step && <OpenContext.Provider value={open}>
                    <SlideStage key={step} phase={phase}>
                        {{
                            start: <StartPage />,
                            login: <LogInPage externalError={externalError} update={update} />,
                            signup: <SignUpPage externalError={externalError} />,
                            profile: <ProfilePage form={form} update={update} />,
                            genres: <GenresPage form={form} update={update} />,
                            done: <DonePage />,
                        }[step]}
                    </SlideStage>
                </OpenContext.Provider>}
            </main>
        </div>
    );
}
