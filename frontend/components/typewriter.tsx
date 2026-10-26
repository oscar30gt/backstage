'use client';

import { useEffect, useState } from "react";
import "./typewriter.css";

export const TYPEWRITER_WRITE_MS = 45;
export const TYPEWRITER_DELETE_MS = 25;

export interface TypewriterProps {
    text: string;
    as?: "h1" | "h2" | "h3" | "p" | "span";
    className?: string;
}

const commonPrefix = (a: string, b: string) => {
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    return i;
};

/**
 * Text that unwrites itself letter by letter and writes the new one whenever `text` changes.
 * The full text is always laid out (the unwritten part is invisible), so lines don't jump while typing.
 */
export function Typewriter({ text, as: Tag = "h1", className = "" }: TypewriterProps) {
    // `full` is the text being typed, `count` how many of its letters are visible
    const [full, setFull] = useState("");
    const [count, setCount] = useState(0);

    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            setFull(text);
            setCount(text.length);
            return;
        }

        let step: () => void;
        let delay: number;

        if (full !== text) {
            if (count > commonPrefix(full, text)) {
                step = () => setCount((c) => c - 1);
                delay = TYPEWRITER_DELETE_MS;
            } else if (text === "") {
                // Fully unwritten: keep the old layout until there is a new text, so the page doesn't jump
                return;
            } else {
                setFull(text);
                return;
            }
        } else if (count < full.length) {
            step = () => setCount((c) => c + 1);
            delay = TYPEWRITER_WRITE_MS;
        } else {
            return;
        }

        const timer = setTimeout(step, delay);
        return () => clearTimeout(timer);
    }, [text, full, count]);

    return (
        <Tag className={`backstage-typewriter ${className}`.trim()} aria-label={text || full}>
            <span aria-hidden="true">{full.slice(0, count)}</span>
            <span className="ghost" aria-hidden="true">{full.slice(count)}</span>
        </Tag>
    );
}
