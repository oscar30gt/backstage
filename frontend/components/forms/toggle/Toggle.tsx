"use client";

import "./toggle.css";

import { Typography } from "@/components/typography";

/**
 * Props for the `Toggle` component.
 */
export interface ToggleProps {

    /**
     * Text before the switch, e.g. `"Following list"`.
     */
    children: string;

    /**
     * Whether it's on.
     */
    checked: boolean;

    /**
     * Called when clicked, with the new value.
     */
    onChange: (checked: boolean) => void;

    /**
     * Greys it out and stops it from being clicked.
     */
    disabled?: boolean;

    /**
     * Extra classes for the row.
     */
    className?: string;
}

/**
 * Row with a text and an on/off switch at the end, like the ones in the settings. Off, the
 * track is grey with a white knob on the left; on, it's white with a black knob on the right.
 * Clicking the text toggles it too. It doesn't keep its own state: the parent passes
 * `checked` and updates it in `onChange`.
 *
 * It's a native checkbox with the `switch` role, so keyboards and screen readers work as usual.
 *
 * @example
 * <Toggle checked={showFollowing} onChange={setShowFollowing}>Following list</Toggle>
 */
export function Toggle({ children, checked, onChange, disabled = false, className = "" }: ToggleProps) {

    return (
        <label className={`backstage-toggle ${className}`.trim()} data-disabled={disabled || undefined}>
            <Typography variant="label" className="toggle-label">{children}</Typography>
            <input
                type="checkbox"
                role="switch"
                checked={checked}
                disabled={disabled}
                onChange={(e) => onChange(e.target.checked)}
            />
            <span className="toggle-track" aria-hidden="true" />
        </label>
    );
}
