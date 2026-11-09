import "./skeleton.css";

import { type CSSProperties, type ReactNode } from "react";

/**
 * Props for the `Skeleton` component.
 */
export interface SkeletonProps {

    /**
     * Roundness of its corners. Defaults to `"small"` for a line of `text` or a `textfield`,
     * `"medium"` otherwise. Ignored for a `button`, which has the button's.
     */
    radius?: "none" | "small" | "medium" | "large" | "full";

    /**
     * Makes it a line of text of this `Typography` variant: as tall as one, with the same room
     * around it, so the content takes the same space once it loads.
     */
    text?: "headline" | "title" | "subtitle" | "body" | "caption" | "label";

    /**
     * Makes it a `Button` of this size, as tall as one and with its corners. Give it the
     * `width` of its label.
     */
    button?: "small" | "medium" | "large";

    /**
     * Makes it a `Textfield`, `Combobox` or `Select`: as tall as one, with the same room under it.
     */
    textfield?: boolean;

    /**
     * Width, e.g. `"60%"` or `"8rem"`. Defaults to all there is.
     */
    width?: string;

    /**
     * `"center"` centers it in its line, e.g. for centered text. Defaults to the start.
     */
    align?: "start" | "center";

    /**
     * Extra classes, e.g. to give it the size of what it stands for.
     */
    className?: string;

    /**
     * Shapes inside it, e.g. the parts of what it stands for, a bit lighter (see `PostSkeleton`).
     */
    children?: ReactNode;
}

/**
 * Shimmering placeholder for content that's still loading. Its size comes from CSS, or from
 * `text` and `width` for a line of text. Hidden from assistive tech: whatever holds it should
 * say it's loading (e.g. with `aria-busy`).
 *
 * @example
 * <Skeleton radius="full" className="backstage-avatar" />
 * <Skeleton text="headline" width="12rem" align="center" />
 * <Skeleton button="small" width="6.5rem" />
 * <Skeleton textfield />
 */
export function Skeleton({ radius, text, button, textfield = false, width, align = "start", className = "", children }: SkeletonProps) {

    return (
        <div
            className={`backstage-skeleton ${className}`.trim()}
            data-radius={radius ?? (text || textfield ? "small" : "medium")}
            data-text={text}
            data-button={button}
            data-textfield={textfield || undefined}
            data-align={align}
            style={width ? { width } as CSSProperties : undefined}
            aria-hidden
        >
            {children}
        </div>
    );
}
