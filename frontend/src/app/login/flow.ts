import { createContext, useContext, useEffect, useEffectEvent, useRef, useState } from "react";

import { SLIDE_LEAVE_TOTAL_MS, type SlidePhase } from "@/components/animation";
import { type SignUpBody } from "@/lib/api/types";

import { TYPEWRITER_DELETE_MS } from "./typewriter";

// ---- Screens ----

/** Screens of the flow, as they're written in the URL (`/login?page=signup`). */
export const LOGIN_STEPS = ["start", "login", "signup", "profile", "genres", "done"] as const;

/** A screen of the flow, see `LOGIN_STEPS`. */
export type LoginStep = typeof LOGIN_STEPS[number];

/**
 * Props of the screens that fill in the profile being signed up. It lives in the page, so it
 * survives moving between them.
 */
export interface ProfileFormProps {

    /**
     * Profile being filled in. `name` may be empty: the username is used then.
     */
    form: SignUpBody;

    /**
     * Changes some fields of `form`, keeping the rest.
     */
    update: (patch: Partial<SignUpBody>) => void;
}

// ---- Moving between screens ----

/**
 * Options of `Open`.
 */
export interface OpenOptions {

    /**
     * Whether the screen takes the place of the current one in the history. For screens there's
     * no going back from: back and forward can't reach the ones shown before it anymore.
     */
    replace?: boolean;

    /**
     * Title shown instead of the screen's own, e.g. a greeting that depends on how the user got there.
     */
    title?: string;
}

/** Moves to another screen, see `useSteps`. */
export type Open = (step: LoginStep, options?: OpenOptions) => void;

/** Shares `open` with the screens, see `useOpen`. */
export const OpenContext = createContext<Open | null>(null);

/**
 * Hook that gives the screens how to move to another one.
 *
 * @example
 * const open = useOpen();
 * open("profile", { replace: true });
 */
export function useOpen(): Open {
    const open = useContext(OpenContext);
    if (!open) throw new Error("useOpen must be used inside OpenContext");
    return open;
}

/** Query parameter that keeps the screen. */
const QUERY_PARAM = "page";

/** Short breath between the old screen leaving and the new one entering. */
const TRANSITION_PAUSE_MS = 150;

const urlOf = (step: LoginStep) => `${window.location.pathname}?${QUERY_PARAM}=${step}`;

// Keeps the entry's state, where Next keeps its own
const replaceUrl = (step: LoginStep) => window.history.replaceState(window.history.state, "", urlOf(step));

/** The screen in the URL, or `null` if there's none or it isn't one. */
export function requestedStep(): LoginStep | null {
    const page = new URLSearchParams(window.location.search).get(QUERY_PARAM);
    return LOGIN_STEPS.find((step) => step === page) ?? null;
}

/**
 * Hook that moves between screens: the shown one's items slide out and its title unwrites, and
 * only once both are done does the next one come in.
 *
 * The screen lives in the URL, so reloading can start on it (see `requestedStep`) and the
 * browser's buttons move between screens, only to the ones shown since the last `begin` or
 * `open` with `replace`. It's written with the browser's own history (which Next follows), so
 * the URL changes right away, together with the screen.
 *
 * @param titles title of each screen.
 * @returns
 * - `step`: screen to render, `null` until `begin`.
 * - `phase`: for the `SlideStage` around it.
 * - `title`: for the `Typewriter`, empty while leaving so it unwrites.
 * - `open`: moves to another screen.
 * - `begin`: shows the first screen straight away. With `animate` off it doesn't slide in
 *   either, e.g. to show a screen the user was already on.
 */
export function useSteps(titles: Record<LoginStep, string>) {
    const [step, setStep] = useState<LoginStep | null>(null);
    const [phase, setPhase] = useState<SlidePhase>("enter");
    // Titles given with `open` or `begin`
    const [given, setGiven] = useState<Partial<Record<LoginStep, string>>>({});

    // Screen in the URL: the one shown, or the one coming in
    const current = useRef<LoginStep>(null);
    // Screen that comes in once the shown one has left
    const next = useRef<LoginStep>(null);
    // Screens back and forward can reach
    const reachable = useRef(new Set<LoginStep>());

    // Pending switch to the next screen, cancelled if the page unmounts first
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);

    const titleOf = (target: LoginStep) => given[target] ?? titles[target];

    const show = (target: LoginStep, animate = true) => {
        setStep(target);
        setPhase(animate ? "enter" : "still");
    };

    /** Starts the transition to `target`, without touching the URL. */
    const goTo = (target: LoginStep) => {
        current.current = target;
        next.current = target;
        if (phase === "leave") return;
        if (step === null) return show(target);
        setPhase("leave");

        // Wait for whatever finishes last: the items sliding out or the title unwriting
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const wait = reducedMotion ? 0 : Math.max(
            titleOf(step).length * TYPEWRITER_DELETE_MS,
            SLIDE_LEAVE_TOTAL_MS,
        ) + TRANSITION_PAUSE_MS;
        timer.current = setTimeout(() => show(next.current!), wait);
    };

    const open: Open = (target, { replace = false, title } = {}) => {
        if (replace) reachable.current.clear();
        reachable.current.add(target);
        setGiven((current) => ({ ...current, [target]: title }));
        goTo(target);
        if (replace) replaceUrl(target);
        else window.history.pushState(null, "", urlOf(target));
    };

    const begin = (first: LoginStep, { animate = true, title }: { animate?: boolean; title?: string } = {}) => {
        reachable.current = new Set([first]);
        setGiven((current) => ({ ...current, [first]: title }));
        current.current = first;
        show(first, animate);
        replaceUrl(first);
    };

    // The browser's back and forward: on to the screen in the URL if it can be reached,
    // otherwise the URL goes back to the shown one
    const browse = useEffectEvent(() => {
        if (!current.current) return;
        const target = requestedStep();
        if (!target || !reachable.current.has(target)) replaceUrl(current.current);
        else if (target !== current.current) goTo(target);
    });
    useEffect(() => {
        const onPopState = () => browse();
        window.addEventListener("popstate", onPopState);
        return () => window.removeEventListener("popstate", onPopState);
    }, []);

    const title = phase === "leave" || step === null ? "" : titleOf(step);
    return { step, phase, title, open, begin };
}
