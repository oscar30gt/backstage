import "./icon.css";

import { type StarIcon } from "@hugeicons/core-free-icons";
import { createElement } from "react";

/** Hugeicons icon (stroke rounded) from `@hugeicons/core-free-icons`, e.g. `SendIcon`. */
export type IconShape = typeof StarIcon;

/** Size of an `Icon`: 20px, 22px or 28px. */
export type IconSize = "s" | "m" | "l";

/**
 * Props for the `Icon` component.
 */
export interface IconProps {

    /**
     * Icon to draw, e.g. `SendIcon`.
     */
    icon: IconShape;

    /**
     * Size of the icon. Defaults to `"m"`.
     */
    size?: IconSize;

    /**
     * Fills its shape. Hugeicons' filled styles aren't free, so this fills the outline's own
     * shape: it only looks right on icons drawn as a single closed shape (star, heart, bookmark...).
     */
    filled?: boolean;
}

/**
 * Hugeicons icon, drawn as an inline SVG in the color of the text around it. Its strokes
 * are 1.5 thick in its 24-unit grid, or `--backstage-icon-stroke`.
 *
 * Each icon is bundled with the app: import only the ones that are used.
 *
 * @example
 * <Icon icon={SendIcon} />
 * <Icon icon={StarIcon} size="l" filled />
 */
export function Icon({ icon, size = "m", filled = false }: IconProps) {

    return (
        <svg className="backstage-icon" data-size={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            {icon.map(([tag, attributes]) => createElement(tag, filled ? { ...attributes, fill: "currentColor" } : attributes))}
        </svg>
    );
}
