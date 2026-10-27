import { JSX } from "react";
import "./button.css";

/** Props of {@link Button}. */
export interface ButtonProps {
    /** Text shown inside the button. */
    label?: string;
    /** Extra classes for the button. */
    className?: string;
    /** Greys it out and stops it from being clicked or focused. */
    disabled?: boolean;

    // As button

    /** Called when clicked. */
    onClick?: () => void;
    /** Native button type. Use `"submit"` to submit the surrounding form. */
    type?: "button" | "submit" | "reset";

    // As link

    /** When set, renders an `<a>` that navigates here instead of a `<button>`. */
    href?: string;
    /** Where to open `href`. `"_blank"` also adds `rel="noopener noreferrer"`. */
    target?: JSX.IntrinsicElements["a"]["target"];

    // Styling

    /** `"primary"` is solid, `"secondary"` is a translucent blurred background. */
    style?: "primary" | "secondary";
    /** Red variant for actions that delete or can't be undone. */
    destructive?: boolean;
    /** `"large"` takes the full width, the others fit their content. */
    size?: "small" | "medium" | "large";
    /** Tabler icon class shown before the label, e.g. `"ti-plus"`. */
    icon?: string;
}

/**
 * Backstage button. Renders a `<button>`, or an `<a>` when `href` is given,
 * with the same look either way.
 *
 * @example
 * <Button label="Next" type="submit" />
 * <Button label="Delete" style="secondary" destructive icon="ti-trash" onClick={remove} />
 * <Button label="Docs" href="/docs" size="small" />
 */
export function Button({
    label = "Button",
    className = "",
    disabled = false,
    onClick,
    type = "button",
    href,
    target,
    style = "primary",
    destructive = false,
    size = "large",
    icon,
}: ButtonProps) {

    const classes = `backstage-button ${className}`.trim();

    // Variants are exposed as data attributes, button.css styles each combination
    const dataAttributes = {
        "data-style": style,
        "data-size": size,
        "data-destructive": destructive || undefined,
    };

    // Same content for both the link and the button
    const content = (
        <>
            {icon && <i className={`ti ${icon}`} aria-hidden="true" />}
            <span>{label}</span>
        </>
    );

    if (href) {
        // An anchor can't be disabled, so the href is removed and it's flagged for assistive tech
        return (
            <a
                className={classes}
                href={disabled ? undefined : href}
                target={target}
                rel={target === "_blank" ? "noopener noreferrer" : undefined}
                onClick={disabled ? undefined : onClick}
                role={disabled ? "link" : undefined}
                aria-disabled={disabled}
                tabIndex={disabled ? -1 : 0}
                {...dataAttributes}
            >
                {content}
            </a>
        );
    }

    return (
        <button
            className={classes}
            type={type}
            onClick={onClick}
            disabled={disabled}
            tabIndex={disabled ? -1 : 0}
            {...dataAttributes}
        >
            {content}
        </button>
    );

}
