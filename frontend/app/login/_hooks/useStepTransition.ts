import { useEffect, useRef, useState } from "react";
import { SLIDE_LEAVE_TOTAL_MS } from "../../../components/animation/slideItem";
import { SlidePhase } from "../../../components/animation/slideStage";
import { TYPEWRITER_DELETE_MS } from "../_components/typewriter";

/** Short breath between the old screen leaving and the new one entering. */
const TRANSITION_PAUSE_MS = 150;

/**
 * Moves between screens with an exit animation: the current screen's items slide out and
 * its title unwrites, and only once both are done does the next screen enter.
 *
 * @param initial first screen to show, or `null` to show nothing until `start` is called
 * (e.g. while finding out where the user should land).
 * @param titleOf heading of each screen, used to know how long unwriting the current one takes.
 * @returns
 * - `step`: screen to render, `null` while there is none yet.
 * - `phase`: for the `SlideStage` around the screen.
 * - `title`: for the `Typewriter`, empty while leaving so it unwrites.
 * - `goTo`: starts the transition to another screen. While one is already running, it changes
 *   the screen that comes in at its end (e.g. the browser's back button pressed meanwhile).
 * - `start`: shows a screen straight away, without the exit animation. For the first one.
 *   With `animate` off it doesn't play the entrance either (phase `"still"`), e.g. to show a
 *   screen the user was already on.
 *
 * @example
 * const { step, phase, title, goTo, start } = useStepTransition<Step>(null, titleOf);
 */
export function useStepTransition<S extends string>(initial: S | null, titleOf: (step: S) => string) {
    const [step, setStep] = useState<S | null>(initial);
    const [phase, setPhase] = useState<SlidePhase>("enter");

    // Pending switch to the next screen, cancelled if the page unmounts first
    const timer = useRef<ReturnType<typeof setTimeout>>(null);
    useEffect(() => () => clearTimeout(timer.current), []);
    // Screen that comes in once the current one has left
    const next = useRef<S>(null);

    const start = (first: S, animate = true) => {
        setStep(first);
        setPhase(animate ? "enter" : "still");
    };

    const goTo = (target: S) => {
        next.current = target;
        if (phase === "leave") return;
        if (step === null) return start(target);
        setPhase("leave");

        // Wait for whatever finishes last: the items sliding out or the title unwriting
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const wait = reducedMotion ? 0 : Math.max(
            titleOf(step).length * TYPEWRITER_DELETE_MS,
            SLIDE_LEAVE_TOTAL_MS,
        ) + TRANSITION_PAUSE_MS;

        timer.current = setTimeout(() => start(next.current!), wait);
    };

    const title = phase === "leave" || step === null ? "" : titleOf(step);
    return { step, phase, title, goTo, start };
}
