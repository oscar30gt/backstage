import { CSSProperties } from "react";
import { parseMarkdown } from "./markdown";
import "./typography.css";

/**
 * Props of `Typography`.
 */
export interface TypographyProps {

    /**
     * The variant of the typography.
     *
     * - `headline`: h1, main title
     * - `title`: h2, section title
     * - `subtitle`: h3, subsection title or small title
     * - `body`: p, main text
     * - `caption`: p, small, gray text
     * - `label`: span, fit-width text.
     *
     * Defaults to `"body"`.
     */
    variant?: "headline" | "title" | "subtitle" | "body" | "caption" | "label";

    /**
     * Element to render instead of the variant's own, to keep the page's heading order
     * while choosing the look apart, e.g. a `body` text that is the page's `h1`, or a `title`
     * inside a button (`span`, as a button can't hold blocks).
     * Defaults to the variant's element (see `variant`).
     */
    as?: "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "p" | "span";

    /**
     * Text alignment. Defaults to the one around it.
     */
    align?: "left" | "center" | "right" | "justify";

    /**
     * Shows the whole text bold.
     */
    bold?: boolean;

    /**
     * Reads basic markdown in `children`: `**bold**` or `__bold__`, `*italic*` or `_italic_`,
     * and `[links](/path)`. A backslash keeps a character as it is, e.g. `\*`.
     * Off by default, so text written by users (names, titles...) is always shown as it is.
     */
    markdown?: boolean;

    /**
     * Id of the element, e.g. for `aria-labelledby`.
     */
    id?: string;

    /**
     * Extra classes for the element.
     */
    className?: string;

    /**
     * Inline styles for the element, only for values that depend on props or state.
     */
    style?: CSSProperties;

    /**
     * Text to show.
     */
    children: string;
}

/** Element each variant renders. */
const TAGS = {
    headline: "h1",
    title: "h2",
    subtitle: "h3",
    body: "p",
    caption: "p",
    label: "span",
} as const;

/**
 * Text of the app, with its size, weight and color set by `variant`. Its styles have no
 * specificity, so a component's own class can still restyle it.
 *
 * @example
 * <Typography variant="title" id="following-heading">Following</Typography>
 * <Typography variant="caption" bold>@oscargt</Typography>
 * <Typography as="h1" bold>Settings</Typography>
 * <Typography markdown>Read the **rules** [here](/rules).</Typography>
 */
export function Typography({
    variant = "body",
    as,
    align,
    bold = false,
    markdown = false,
    id,
    className = "",
    style,
    children,
}: TypographyProps) {

    const Tag = as ?? TAGS[variant];

    return <Tag
        id={id}
        className={`backstage-typography ${className}`.trim()}
        style={style}
        data-variant={variant}
        data-align={align}
        data-bold={bold || undefined}
    >
        {markdown ? parseMarkdown(children) : children}
    </Tag>;
}
