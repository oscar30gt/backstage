'use client';

import { SubmitEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import logo from "../../assets/logo.png";
import { Button } from "../../components/button";
import { Typewriter, TYPEWRITER_DELETE_MS } from "../../components/typewriter";
import { Textfield } from "../../components/forms/textfield";
import { BottomActions } from "../../components/layout/bottomActions";
import { Slide, SlidePhase, SlideStage, SLIDE_LEAVE_TOTAL_MS } from "../../components/layout/slide";
import { supabase } from "../../lib/authentication/supabase";
import "./page.css";

type Step =
    | "welcome"
    | "login"
    | "signup-credentials"
    | "signup-profile"
    | "signup-genres"
    | "done";

// Genres are free text in the database (artists.genres, posts.genre), saved in lowercase
const GENRES = [
    "Pop", "Rock", "Indie", "Hip-Hop", "Rap", "R&B", "Reggaeton", "Latin",
    "Electronic", "Techno", "House", "Jazz", "Blues", "Soul", "Funk", "Metal",
    "Punk", "Folk", "Country", "Classical", "Flamenco", "K-Pop",
];
const MAX_GENRES = 3;
const MIN_PASSWORD_LENGTH = 6; // Supabase Auth default

// Short breath between the old screen leaving and the new one entering
const TRANSITION_PAUSE_MS = 150;

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";

export default function Login() {
    const router = useRouter();

    const [step, setStep] = useState<Step>("welcome");
    const [phase, setPhase] = useState<SlidePhase>("enter");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [username, setUsername] = useState("");
    const [name, setName] = useState("");
    const [genres, setGenres] = useState<string[]>([]);

    // Title of the last screen, depends on how the user got there
    const [doneTitle, setDoneTitle] = useState("");

    const transitionTimer = useRef<ReturnType<typeof setTimeout>>(null);
    useEffect(() => () => clearTimeout(transitionTimer.current), []);

    const titleFor = (s: Step) => {
        switch (s) {
            case "welcome": return "Never miss a show again";
            case "login": return "Welcome back";
            case "signup-credentials": return "This won't take long";
            case "signup-profile": return "How should we call you?";
            case "signup-genres": return `Top genres, ${firstName(name)}?`;
            case "done": return doneTitle;
        }
    };

    // Old items slide out and the title unwrites, then the new screen slides in and writes its title
    const goTo = (next: Step) => {
        if (phase === "leave") return;
        setError("");
        setPhase("leave");

        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const wait = reducedMotion ? 0 : Math.max(
            titleFor(step).length * TYPEWRITER_DELETE_MS,
            SLIDE_LEAVE_TOTAL_MS,
        ) + TRANSITION_PAUSE_MS;

        transitionTimer.current = setTimeout(() => {
            setStep(next);
            setPhase("enter");
        }, wait);
    };

    const toggleGenre = (genre: string) => {
        setGenres((current) => current.includes(genre)
            ? current.filter((a) => a !== genre)
            : current.length < MAX_GENRES ? [...current, genre] : current);
    };

    async function logIn(e: SubmitEvent) {
        e.preventDefault();
        setLoading(true);
        setError("");

        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        setLoading(false);

        if (error) {
            setError(error.message);
            return;
        }

        const meta = data.user.user_metadata ?? {};
        const who = firstName(meta.name ?? meta.username ?? "");
        setDoneTitle(who ? `Good to see you again, ${who}` : "Good to see you again");
        goTo("done");
    }

    function submitCredentials(e: SubmitEvent) {
        e.preventDefault();
        if (password.length < MIN_PASSWORD_LENGTH) {
            setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
            return;
        }
        if (password !== confirmPassword) {
            setError("Passwords don't match");
            return;
        }
        goTo("signup-profile");
    }

    function submitProfile(e: SubmitEvent) {
        e.preventDefault();
        goTo("signup-genres");
    }

    async function createAccount(e: SubmitEvent) {
        e.preventDefault();
        setLoading(true);
        setError("");

        // Profile data travels with the sign up, so the account is created in a single request
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: {
                    username: username.replace(/^@/, ""),
                    name: name.trim(),
                    top_genres: genres.map((g) => g.toLowerCase()),
                },
            },
        });
        setLoading(false);

        if (error) {
            setError(error.message);
            return;
        }

        // Without a session, the project requires confirming the email first
        setDoneTitle(data.session
            ? `Welcome, ${firstName(name)}`
            : `Check your inbox, ${firstName(name)}`);
        goTo("done");
    }

    const errorMessage = error && <p className="error" role="alert">{error}</p>;

    function renderStep() {
        switch (step) {
            case "welcome":
                return <BottomActions>
                    <Slide index={1}>
                        <Button label="Sign Up" style="secondary" onClick={() => goTo("signup-credentials")} />
                    </Slide>
                    <Slide index={0}>
                        <Button label="Log In" style="primary" onClick={() => goTo("login")} />
                    </Slide>
                </BottomActions>;

            case "login":
                return <form onSubmit={logIn}>
                    <Slide index={0}>
                        <Textfield type="email" label="Email" placeholder="mail@example.com" value={email} onChange={setEmail} />
                    </Slide>
                    <Slide index={1}>
                        <Textfield type="password" label="Password" placeholder="password" value={password} onChange={setPassword} />
                    </Slide>
                    {errorMessage}

                    <BottomActions>
                        <Slide index={2}>
                            <Button label={loading ? "Logging in..." : "Next"} type="submit" disabled={loading || !email || !password} />
                        </Slide>
                    </BottomActions>
                </form>;

            case "signup-credentials":
                return <form onSubmit={submitCredentials}>
                    <Slide index={0}>
                        <Textfield type="email" label="Email" placeholder="mail@example.com" value={email} onChange={setEmail} />
                    </Slide>
                    <Slide index={1}>
                        <Textfield type="password" label="Password" placeholder="password" value={password} onChange={setPassword} />
                    </Slide>
                    <Slide index={2}>
                        <Textfield type="password" label="Confirm password" placeholder="confirm password" value={confirmPassword} onChange={setConfirmPassword} />
                    </Slide>
                    {errorMessage}

                    <BottomActions>
                        <Slide index={3}>
                            <Button label="Next" type="submit" disabled={!email || !password || !confirmPassword} />
                        </Slide>
                    </BottomActions>
                </form>;

            case "signup-profile":
                return <form onSubmit={submitProfile}>
                    <Slide index={0}>
                        <Textfield label="Username" placeholder="@username" value={username} onChange={setUsername} />
                    </Slide>
                    <Slide index={1}>
                        <Textfield label="Real name" placeholder="real name" value={name} onChange={setName} />
                    </Slide>
                    {errorMessage}

                    <BottomActions>
                        <Slide index={2}>
                            <Button label="Next" type="submit" disabled={!username.replace(/^@/, "").trim() || !name.trim()} />
                        </Slide>
                    </BottomActions>
                </form>;

            case "signup-genres":
                return <form onSubmit={createAccount}>
                    <div className="genres">
                        {GENRES.map((genre, i) => {
                            const selected = genres.includes(genre);
                            // Bubbles ripple in quickly, one after another
                            return <Slide key={genre} index={i * 0.2}>
                                <GenreBubble
                                    name={genre}
                                    selected={selected}
                                    disabled={!selected && genres.length >= MAX_GENRES}
                                    onToggle={() => toggleGenre(genre)}
                                />
                            </Slide>;
                        })}
                    </div>
                    <Slide index={GENRES.length * 0.2}>
                        {/* Keyed by the count so it pops every time it changes */}
                        <p className="counter" key={genres.length}>{genres.length}/{MAX_GENRES}</p>
                    </Slide>
                    {errorMessage}

                    <BottomActions>
                        <Slide index={GENRES.length * 0.2 + 1}>
                            <Button
                                label={loading ? "Creating account..." : "Create Account"}
                                type="submit"
                                disabled={loading || genres.length < MAX_GENRES}
                            />
                        </Slide>
                    </BottomActions>
                </form>;

            case "done":
                return <BottomActions>
                    <Slide index={0}>
                        <Button label="Done" onClick={() => router.push("/")} />
                    </Slide>
                </BottomActions>;
        }
    }

    return <main id="login-form">
        <Link href="/" className="home-link">
            <Image src={logo} alt="Backstage home" width={388} height={75} priority />
        </Link>
        <Typewriter text={phase === "leave" ? "" : titleFor(step)} />

        {/* A new key per step remounts the stage, so its items slide in again */}
        <SlideStage key={step} phase={phase}>
            {renderStep()}
        </SlideStage>
    </main>;
}

function GenreBubble({ name, selected, disabled, onToggle }: {
    name: string;
    selected: boolean;
    disabled?: boolean;
    onToggle: () => void;
}) {
    return <button
        type="button" // Inside a form, a plain button would submit it
        className={`genre-bubble ${selected ? "selected" : ""}`}
        disabled={disabled}
        onClick={onToggle}
        aria-pressed={selected}
    >
        {name}
    </button>;
}