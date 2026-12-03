"use client";

import "./extensibleText.css";

import { useLayoutEffect, useRef, useState } from "react";

import { Sheet } from "@/components/sheet";
import { Typography } from "@/components/typography";

/**
 * Props for the `ExtensibleText` component.
 */
export interface ExtensibleTextProps {

    /**
     * The whole text. Its line breaks are kept.
     */
    text: string;

    /**
     * Title of the sheet with the whole text, e.g. `"About Drake"`.
     */
    title: string;

    /**
     * Classes of the cut text, for the page's spacing.
     */
    className?: string;
}

/**
 * A text of any length, keeping its line breaks. A long one is cut to a few lines, its last one
 * fading into a "read more" button that opens the whole of it in a sheet.
 *
 * @example
 * <ExtensibleText title={`About ${artist.name}`} text={artist.biography} />
 */
export function ExtensibleText({ text, title, className }: ExtensibleTextProps) {

    const clamp = useRef<HTMLDivElement>(null);
    // Longer than the clamp, so it's cut and can be read whole in the sheet
    const [clamped, setClamped] = useState(false);
    const [reading, setReading] = useState(false);

    // Measured again when its width (and so its lines) changes
    useLayoutEffect(() => {
        const element = clamp.current;
        if (!element) return;
        const measure = () => setClamped(element.scrollHeight > element.clientHeight + 1);
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, [text]);

    return <>
        <div ref={clamp} className={className ? `backstage-extensible-text ${className}` : "backstage-extensible-text"}>
            <Typography className="extensible-text-content">{text}</Typography>
            {clamped && <button type="button" className="extensible-text-more" onClick={() => setReading(true)}>
                read more
            </button>}
        </div>

        {reading && <Sheet title={title} resizable onClose={() => setReading(false)}>
            <Typography className="extensible-text-content">{text}</Typography>
        </Sheet>}
    </>;
}
