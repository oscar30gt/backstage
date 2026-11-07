import { MouseEvent, FocusEvent, useId, useRef } from "react";
import "./textfield.css";

/**
 * Icon at the end of a `Textfield` that shows a message when hovered or focused.
 */
export interface TextfieldHint {

    /** Tabler icon class, e.g. `"ti-circle-check"`. */
    icon: string;

    /** Sets the color: error is red, warn yellow, info blue and success green. */
    level: "error" | "warn" | "info" | "success";

    /** Message shown when hovered. Also read by screen readers as the field's description. */
    text: string;
}

/**
 * Props of `Textfield`.
 */
export interface TextfieldProps {

    /**
     * Name of the field, shown small above the input once it has a value. An empty one (`""`)
     * means no label: only the placeholder, which fades out when typing.
     */
    label?: string;

    /** Extra classes for the wrapper. */
    className?: string;

    /** Stops the user from editing it. */
    disabled?: boolean;

    /** Hint shown inside the input while it's empty. */
    placeholder?: string;

    /** Status icon at the end of the field, e.g. whether a username is available. */
    hint?: TextfieldHint;


    // Value

    /** Current value. Pass it together with `onChange` to make it controlled. */
    value?: string;

    /** Called with the new value on every change. */
    onChange?: (value: string) => void;


    // Native input

    /**
     * Native input type. The value is always a string:
     * - `"number"`: digits only, with the numeric keyboard on phones and no arrows. See `min`, `max` and `step`.
     * - `"date"`: `YYYY-MM-DD`, picked from the device's calendar.
     * - `"time"`: `HH:MM`, picked from the device's clock.
     */
    type?: "text" | "password" | "email" | "url" | "number" | "date" | "time";

    /** Lowest number accepted, for `"number"`. */
    min?: number;

    /** Highest number accepted, for `"number"`. */
    max?: number;

    /** Step between accepted numbers, for `"number"`, e.g. `1` for whole ones. Defaults to `"any"`. */
    step?: number;
}

/**
 * Handlers that select the whole text of an input when it's focused, so it can be replaced
 * right away. Shared by every field.
 *
 * A click that focuses the input would put the caret where it was clicked, undoing the
 * selection: its mouseup is cancelled. Later clicks move the caret as usual.
 *
 * @example
 * const selectOnFocus = useSelectOnFocus();
 * <input {...selectOnFocus} />
 */
export function useSelectOnFocus() {
    const focusingClick = useRef(false);

    return {
        onFocus: (e: FocusEvent<HTMLInputElement>) => e.currentTarget.select(),
        onMouseDown: (e: MouseEvent<HTMLInputElement>) => { focusingClick.current = document.activeElement !== e.currentTarget; },
        onMouseUp: (e: MouseEvent<HTMLInputElement>) => {
            if (focusingClick.current) e.preventDefault();
            focusingClick.current = false;
        },
    };
}

/**
 * Props of `TextfieldLabel`.
 */
export interface TextfieldLabelProps {

    /** Id of the input it names. */
    htmlFor: string;

    /** See `TextfieldProps`. */
    label?: string;

    /** See `TextfieldProps`. */
    placeholder: string;
}

/**
 * Floating label of a field: it draws the placeholder, so it can animate into the label. With
 * both, CSS shows one or the other depending on whether the input is empty. It goes right after
 * the input, inside `.backstage-textfield`. Shared by every field that looks like a `Textfield`.
 */
export function TextfieldLabel({ htmlFor, label, placeholder }: TextfieldLabelProps) {
    return <label htmlFor={htmlFor}>
        {label === ""
            ? <span className="placeholder">{placeholder}</span>
            : label && placeholder
                ? <>
                    <span className="placeholder">{placeholder}</span>
                    <span className="label">{label}</span>
                </>
                : <span>{label ?? placeholder}</span>}
    </label>;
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
 * <Textfield label="Username" hint={{ icon: "ti-circle-check", level: "success", text: "Available" }} />
 * <Textfield label="" placeholder="Type your full name" value={name} onChange={setName} />
 * <Textfield type="number" placeholder="Min price" min={0} step={1} value={price} onChange={setPrice} />
 * <Textfield type="date" placeholder="Date" value={date} onChange={setDate} />
 */
export function Textfield({
    label,
    className = "",
    disabled = false,
    placeholder = "",
    hint,
    value,
    onChange,
    type = "text",
    min,
    max,
    step,
}: TextfieldProps) {

    // Links the label to its input, unique even with several textfields on screen
    const id = useId();
    const hintId = `${id}-hint`;
    const selectOnFocus = useSelectOnFocus();

    return <div
        className={`backstage-textfield ${className}`.trim()}
        data-type={type}
        data-filled={value ? "" : undefined}
        data-hint={hint?.level}
        data-placeholder-only={label === "" ? "" : undefined}
    >
        <input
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
        />

        <TextfieldLabel htmlFor={id} label={label} placeholder={placeholder} />

        {/* Focusable, so keyboard users can open the message too */}
        {hint && <span className="hint" data-level={hint.level} tabIndex={0}>
            <i className={`ti ${hint.icon}`} aria-hidden="true" />
            <span className="hint-text" id={hintId} role="tooltip">{hint.text}</span>
        </span>}
    </div>;
}
