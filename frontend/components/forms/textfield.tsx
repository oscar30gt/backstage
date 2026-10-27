import { useId } from "react";
import "./textfield.css";

/** Icon at the end of a {@link Textfield} that shows a message when hovered or focused. */
export interface TextfieldHint {
    /** Tabler icon class, e.g. `"ti-circle-check"`. */
    icon: string;
    /** Sets the color: error is red, warn yellow, info blue and success green. */
    level: "error" | "warn" | "info" | "success";
    /** Message shown when hovered. Also read by screen readers as the field's description. */
    text: string;
}

/** Props of {@link Textfield}. */
export interface TextfieldProps {
    /** Name of the field, shown small above the input once it has a value. */
    label?: string;
    /** Extra classes for the wrapper. */
    className?: string;
    /** Stops the user from editing it. */
    disabled?: boolean;
    /** Hint shown inside the input while it's empty. */
    placeholder?: string;
    /** Status icon at the end of the field, e.g. whether a username is available. */
    hint?: TextfieldHint;

    /** Current value. Pass it together with `onChange` to make it controlled. */
    value?: string;
    /** Called with the new value on every change. */
    onChange?: (value: string) => void;

    /** Native input type. */
    type?: "text" | "password" | "email" | "number";
}

/**
 * Underlined text input with a floating label: the placeholder shows while it's empty,
 * and the label moves above the input once it has a value. If only one of `label` or
 * `placeholder` is given, it's used for both. A soft light rises from the line when focused.
 *
 * @example
 * <Textfield type="email" label="Email" placeholder="mail@example.com" value={email} onChange={setEmail} />
 * <Textfield label="Username" hint={{ icon: "ti-circle-check", level: "success", text: "Available" }} />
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
}: TextfieldProps) {
    const classes = `backstage-textfield ${className}`.trim();
    // Links the label to its input, unique even with several textfields on screen
    const id = useId();
    const hintId = `${id}-hint`;

    return (
        <div className={classes} data-filled={value ? "" : undefined} data-hint={hint ? "" : undefined}>
            <input
                id={id}
                type={type}
                placeholder="" // Needed for (:placeholder-shown) to work
                disabled={disabled}
                value={value}
                onChange={(e) => onChange?.(e.target.value)}
                aria-describedby={hint ? hintId : undefined}
            />
            {/* The visible placeholder is drawn by the label, so it can animate into the label */}
            <label htmlFor={id}>
                {label && placeholder ? (
                    // CSS shows one or the other, depending on whether the input is empty
                    <>
                        <span className="placeholder">{placeholder}</span>
                        <span className="label">{label}</span>
                    </>
                ) : (
                    <span>{label ?? placeholder}</span>
                )}
            </label>
            {hint && (
                // Focusable, so keyboard users can open the message too
                <span className="hint" data-level={hint.level} tabIndex={0}>
                    <i className={`ti ${hint.icon}`} aria-hidden="true" />
                    <span className="hint-text" id={hintId} role="tooltip">{hint.text}</span>
                </span>
            )}
        </div>
    );
}
