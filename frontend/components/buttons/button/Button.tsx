import "./button.css";

import { type JSX } from "react";

import { Icon, type IconShape } from "@/components/icon";
import { Typography } from "@/components/typography";

/**
 * Props for the `Button` component.
 */
export interface ButtonProps {

    /**
     * Text shown inside the button.
     */
    label?: string;

    /**
     * Extra classes for the button.
     */
    className?: string;

    /**
     * Greys it out and stops it from being clicked or focused.
     */
    disabled?: boolean;

    // ---- As button ----

    /**
     * Called when clicked.
     */
    onClick?: () => void;

    /**
     * Native button type. Use `"submit"` to submit the surrounding form.
     */
    type?: "button" | "submit" | "reset";

    // ---- As link ----

    /**
     * When set, renders an `<a>` that navigates here instead of a `<button>`.
     */
    href?: string;

    /**
     * Where to open `href`. `"_blank"` also adds `rel="noopener noreferrer"`.
     */
    target?: JSX.IntrinsicElements["a"]["target"];

    // ---- Styling ----

    /**
     * `"primary"` is solid, `"secondary"` is a translucent blurred background.
     */
    variant?: "primary" | "secondary";

    /**
     * Red variant for actions that delete or can't be undone.
     */
    destructive?: boolean;

    /**
     * Padding, text size and corner radius. Defaults to `"large"`.
     */
    size?: "small" | "medium" | "large";

    /**
     * Takes the full width instead of fitting its content.
     */
    fill?: boolean;

    /**
     * Icon shown before the label, e.g. `Add01Icon`.
     */
    icon?: IconShape;
}

/**
 * Backstage button. Renders a `<button>`, or an `<a>` when `href` is given,
 * with the same look either way.
 *
 * @example
 * <Button label="Next" type="submit" fill />
 * <Button label="Delete" variant="secondary" destructive icon={Delete02Icon} onClick={remove} />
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
    variant = "primary",
    destructive = false,
    size = "large",
    fill = false,
    icon,
}: ButtonProps) {

    const classes = `backstage-button ${className}`.trim();

    // Variants are exposed as data attributes, button.css styles each combination
    const dataAttributes = {
        "data-variant": variant,
        "data-size": size,
        "data-destructive": destructive || undefined,
        "data-fill": fill || undefined,
    };

    // Same content for both the link and the button
    const content = <>
        {icon && <Icon icon={icon} />}
        <Typography variant="label">{label}</Typography>
    </>;

    // An anchor can't be disabled, so the href is removed and it's flagged for assistive tech
    if (href) return <a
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
    </a>;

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
