"use client";

import "./headerToggle.css";

import { type CSSProperties } from "react";

import { IconButton } from "@/components/buttons";
import { type IconShape } from "@/components/icon";

/**
 * Props for the `HeaderToggle` component.
 */
export interface HeaderToggleProps {

    /**
     * Icon shown, e.g. `StarIcon`.
     */
    icon: IconShape;

    /**
     * Whether the icon is shown filled while on (e.g. a solid star).
     * Only looks right on single closed shapes, like `StarIcon`, `FavouriteIcon` or `Bookmark01Icon`.
     */
    pressedFilled?: boolean;

    /**
     * What it toggles. There's no visible text, so it's read by assistive tech and shown as a tooltip.
     */
    label: string;

    /**
     * Whether it's on.
     */
    pressed: boolean;

    /**
     * Called when clicked, with the new value.
     */
    onToggle: (pressed: boolean) => void;

    /**
     * Any CSS color. While on, the icon takes it and the background a faded version. Defaults to white.
     */
    accent?: string;

    /**
     * Greys it out and stops it from being clicked.
     */
    disabled?: boolean;

    /**
     * Extra classes for the button.
     */
    className?: string;
}

/**
 * On/off `IconButton`, round and a bit smaller than the others (same icon size). On, the icon
 * takes the accent color over a faded version of it. It doesn't keep its own state: the parent
 * passes `pressed` and updates it in `onToggle`.
 *
 * @example
 * <HeaderToggle icon={StarIcon} pressedFilled label="Favorite" accent="#f9da60"
 *     pressed={favorite} onToggle={setFavorite} />
 */
export function HeaderToggle({
    icon,
    pressedFilled = false,
    label,
    pressed,
    onToggle,
    accent,
    disabled = false,
    className = "",
}: HeaderToggleProps) {

    return (
        <IconButton
            icon={icon}
            filled={pressed && pressedFilled}
            label={label}
            aria-pressed={pressed}
            disabled={disabled}
            className={`backstage-header-toggle ${className}`.trim()}
            // Left unset when not given, so iconButton.css's default applies
            style={accent ? { "--icon-button-accent": accent } as CSSProperties : undefined}
            onClick={() => onToggle(!pressed)}
        />
    );
}
