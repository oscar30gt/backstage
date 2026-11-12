"use client";

import "./textfield.css";

import { useId, useLayoutEffect, useRef } from "react";

import { Icon, type IconShape } from "@/components/icon";
import { useSelectOnFocus } from "@/hooks/useSelectOnFocus";

import { TextfieldLabel } from "./TextfieldLabel";

/**
 * Icon at the end of a `Textfield` that shows a message when hovered or focused.
 */
export interface TextfieldHint {

    /**
     * Icon to show, e.g. `CheckmarkCircle02Icon`.
     */
    icon: IconShape;

    /**
     * Sets the color: error is red, warn yellow, info blue and success green.
     */
    level: "error" | "warn" | "info" | "success";

    /**
     * Message shown when hovered. Also read by screen readers as the field's description.
     */
    text: string;
}

/**
 * Props for the `Textfield` component.
 */
export interface TextfieldProps {

    /**
     * Name of the field, shown small above the input once it has a value. An empty one (`""`)
     * means no label: only the placeholder, which fades out when typing.
     */
    label?: string;

    /**
     * Hint shown inside the input while it's empty.
     */
    placeholder?: string;

    /**
     * Extra classes for the wrapper.
     */
    className?: string;

    /**
     * Stops the user from editing it.
     */
    disabled?: boolean;

    /**
     * Status icon at the end of the field, e.g. whether a username is available.
     */
    hint?: TextfieldHint;

    // ---- Value ----

    /**
     * Current value. Pass it together with `onChange` to make it controlled.
     */
    value?: string;

    /**
     * Called with the new value on every change.
     */
    onChange?: (value: string) => void;

    // ---- Native input ----

    /**
     * Native input type. The value is always a string:
     * - `"number"`: digits only, with the numeric keyboard on phones and no arrows. See `min`, `max` and `step`.
     * - `"date"`: `YYYY-MM-DD`, picked from the device's calendar.
     * - `"time"`: `HH:MM`, picked from the device's clock.
     */
    type?: "text" | "password" | "email" | "url" | "number" | "date" | "time";

    /**
     * Lowest number accepted, for `"number"`.
     */
    min?: number;

    /**
     * Highest number accepted, for `"number"`.
     */
    max?: number;

    /**
     * Step between accepted numbers, for `"number"`, e.g. `1` for whole ones. Defaults to `"any"`.
     */
    step?: number;

    /**
     * Takes several lines, growing with them, e.g. for a description. Only for `"text"`.
     * Unlike the single-line one, focusing it doesn't select its text.
     */
    multiline?: boolean;
}

/**
 * Underlined text input with a floating label: the placeholder shows while it's empty,
 * and the label moves above the input once it has a value. If only one of `label` or
 * `placeholder` is given, it's used for both, unless `label` is `""`: then the placeholder
 * stays where it is and fades out once there's a value. A soft light rises from the line when focused.
 * Focusing it selects its whole text, so it can be replaced right away.
 *
 * @example
 * <Textfield type="email" label="Email" placeholder="mail@example.com" value={email} onChange={setEmail} />
 * <Textfield label="Username" hint={{ icon: CheckmarkCircle02Icon, level: "success", text: "Available" }} />
 * <Textfield label="" placeholder="Type your full name" value={name} onChange={setName} />
 * <Textfield type="number" placeholder="Min price" min={0} step={1} value={price} onChange={setPrice} />
 * <Textfield type="date" placeholder="Date" value={date} onChange={setDate} />
 * <Textfield placeholder="Description" multiline value={description} onChange={setDescription} />
 */
export function Textfield({
    label,
    placeholder = "",
    className = "",
    disabled = false,
    hint,
    value,
    onChange,
    type = "text",
    min,
    max,
    step,
    multiline = false,
}: TextfieldProps) {

    // Links the label to its input, unique even with several textfields on screen
    const id = useId();
    const hintId = `${id}-hint`;
    const selectOnFocus = useSelectOnFocus();
    const textarea = useRef<HTMLTextAreaElement>(null);

    // Grows with its lines where the browser doesn't do it on its own (`field-sizing`)
    useLayoutEffect(() => {
        const element = textarea.current;
        if (!element || CSS.supports("field-sizing", "content")) return;
        element.style.height = "auto";
        element.style.height = `${element.scrollHeight}px`;
    }, [value, multiline]);

    return (
        <div
            className={`backstage-textfield ${className}`.trim()}
            data-type={type}
            data-filled={!!value || undefined}
            data-hint={hint?.level}
            data-placeholder-only={label === "" || undefined}
            data-multiline={multiline || undefined}
        >
            {multiline ? <textarea
                ref={textarea}
                id={id}
                placeholder="" // Needed for (:placeholder-shown) to work
                rows={1}
                disabled={disabled}
                value={value}
                onChange={(e) => onChange?.(e.target.value)}
                aria-describedby={hint ? hintId : undefined}
            /> : <input
                id={id}
                type={type}
                placeholder="" // Needed for (:placeholder-shown) to work
                disabled={disabled}
                value={value}
                onChange={(e) => onChange?.(e.target.value)}
                {...type === "number" && {
                    inputMode: step === undefined || step % 1 ? "decimal" : "numeric",
                    min,
                    max,
                    step: step ?? "any",
                    // The wheel would change the number while scrolling the page
                    onWheel: (e) => e.currentTarget.blur(),
                }}
                {...selectOnFocus}
                aria-describedby={hint ? hintId : undefined}
            />}

            <TextfieldLabel htmlFor={id} label={label} placeholder={placeholder} />

            {/* Focusable, so keyboard users can open the message too */}
            {hint && <span className="textfield-hint" data-level={hint.level} tabIndex={0}>
                <Icon icon={hint.icon} size="s" />
                <span className="textfield-hint-text" id={hintId} role="tooltip">{hint.text}</span>
            </span>}
        </div>
    );
}
