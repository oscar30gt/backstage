import "./genreBubble.css";

import { Typography } from "@/components/typography";

/**
 * Props for the `GenreBubble` component.
 */
export interface GenreBubbleProps {

    /**
     * Genre shown inside.
     */
    name: string;

    /**
     * Whether it's picked. Selected bubbles swap accent and background colors.
     */
    selected: boolean;

    /**
     * Faded and not clickable, e.g. when the limit of genres has been reached.
     */
    disabled?: boolean;

    /**
     * Called when clicked, to select or deselect it.
     */
    onToggle: () => void;
}

/** Pill that toggles a genre on and off, e.g. while signing up or filtering the feed. */
export function GenreBubble({ name, selected, disabled, onToggle }: GenreBubbleProps) {

    return (
        <button
            type="button" // Inside a form, a plain button would submit it
            className="genre-bubble"
            disabled={disabled}
            onClick={onToggle}
            aria-pressed={selected}
        >
            <Typography variant="label">{name}</Typography>
        </button>
    );
}
