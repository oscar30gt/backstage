"use client";

import "./collapsible.css";

import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { type ReactNode, useId } from "react";

import { Icon } from "@/components/icon";
import { Typography } from "@/components/typography";

/**
 * Props for the `Collapsible` component.
 */
export interface CollapsibleProps {

    /**
     * Its heading, which opens and closes it, e.g. `"Location"`.
     */
    title: string;

    /**
     * Shown under the title, e.g. how many are picked. Empty for nothing.
     */
    summary?: string;

    /**
     * Whether it's open.
     */
    open: boolean;

    /**
     * Called when the title is pressed, to open or close it.
     */
    onToggle: () => void;

    /**
     * What it shows while open.
     */
    children: ReactNode;
}

/**
 * Section that opens and closes by pressing its title: its content grows down from under it,
 * and shrinks back, while the chevron at the end turns. Closed, its content is hidden from
 * screen readers and the keyboard.
 *
 * @example
 * <Collapsible title="Genre" open={open === "genre"} onToggle={() => toggle("genre")}>
 *     <GenreBubbles ... />
 * </Collapsible>
 */
export function Collapsible({ title, summary = "", open, onToggle, children }: CollapsibleProps) {

    const id = useId();

    return (
        <section className="backstage-collapsible" data-open={open || undefined}>
            <button type="button" className="collapsible-header" aria-expanded={open} aria-controls={id} onClick={onToggle}>
                <Typography variant="subtitle" bold as="h3">{title}</Typography>
                {summary && <Typography variant="caption" className="collapsible-summary">{summary}</Typography>}
                <Icon icon={ArrowDown01Icon} />
            </button>
            <div className="collapsible-body" id={id} inert={!open}>
                <div className="collapsible-content">
                    <div className="collapsible-inner">{children}</div>
                </div>
            </div>
        </section>
    );
}
