"use client";

import "./typewriter.css";

import { useEffect, useState } from "react";

/** Time, in milliseconds, to write each letter. */
export const TYPEWRITER_WRITE_MS = 45;

/** Time, in milliseconds, to unwrite each letter. Faster than writing. */
export const TYPEWRITER_DELETE_MS = 25;

/**
 * Props for the `Typewriter` component.
 */
export interface TypewriterProps {

    /**
     * Text to show. Changing it unwrites the old one and writes the new one. `""` unwrites everything.
     */
    text: string;

    /**
     * Element to render.
     */
    as?: "h1" | "h2" | "h3" | "p" | "span";

    /**
     * Whether to type. When `false`, the text is shown straight away.
     */
    animate?: boolean;

    /**
     * Extra classes for the element.
     */
    className?: string;
}

/** Number of leading letters two strings share. */
const commonPrefix = (a: string, b: string) => {
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    return i;
};

/**
 * Text that unwrites itself letter by letter and writes the new one whenever `text` changes.
 * Letters the old and new text share at the start are kept.
 *
 * The full text is always laid out (the unwritten part is invisible), so lines don't jump
 * while typing. Users with reduced motion get the new text straight away.
 *
 * @example
 * <Typewriter text={leaving ? "" : "Welcome back"} />
 */
export function Typewriter({ text, as: Tag = "h1", animate = true, className = "" }: TypewriterProps) {

    // `full` is the text being typed, `count` how many of its letters are visible
    const [full, setFull] = useState("");
    const [count, setCount] = useState(0);

    // Each run schedules a single step towards `text`; the state change triggers the next one
    useEffect(() => {
        if (!animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            setFull(text);
            setCount(text.length);
            return;
        }

        let step: () => void;
        let delay: number;

        if (full !== text) {
            if (count > commonPrefix(full, text)) {
                // Still showing letters the new text doesn't have: unwrite one
                step = () => setCount((c) => c - 1);
                delay = TYPEWRITER_DELETE_MS;
            } else if (text === "") {
                // Fully unwritten: keep the old layout until there is a new text, so the page doesn't jump
                return;
            } else {
                // Only shared letters left: start typing the new text from here
                setFull(text);
                return;
            }
        } else if (count < full.length) {
            // Write the next letter
            step = () => setCount((c) => c + 1);
            delay = TYPEWRITER_WRITE_MS;
        } else {
            // Done
            return;
        }

        const timer = setTimeout(step, delay);
        // If `text` changes mid-step, drop the pending step and plan again from the new state
        return () => clearTimeout(timer);
    }, [text, full, count, animate]);

    // Screen readers get the whole text at once instead of letter by letter
    return (
        <Tag className={`typewriter ${className}`.trim()} aria-label={text || full}>
            <span aria-hidden="true">{full.slice(0, count)}</span>
            <span className="typewriter-ghost" aria-hidden="true">{full.slice(count)}</span>
        </Tag>
    );
}
