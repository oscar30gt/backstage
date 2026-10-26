import { JSX } from "react";
import "./button.css";

export interface ButtonProps {
    label?: string;
    className?: string;
    disabled?: boolean;
    
    // As button
    onClick?: () => void;
    type?: "button" | "submit" | "reset";

    // As link
    href?: string;
    target?: JSX.IntrinsicElements["a"]["target"];
    
    // Styling
    style?: "primary" | "secondary";
    destructive?: boolean;
    size?: "small" | "medium" | "large";
    icon?: string;
}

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

    const dataAttributes = {
        "data-style": style,
        "data-size": size,
        "data-destructive": destructive || undefined,
    };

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