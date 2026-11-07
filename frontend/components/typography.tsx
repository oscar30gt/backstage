import { CSSProperties, ReactNode } from "react";
import Link from "next/link";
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
     * Defaults to "body".
     */
    variant?: "headline" | "title" | "subtitle" | "body" | "caption" | "label"

    /**
     * Element to render instead of the variant's own, to keep the page's heading order
     * while choosing the look apart, e.g. a `body` text that is the page's `h1`, or a `title`
     * inside a button (`span`, as a button can't hold blocks).
     * Defaults to the variant's element (see `variant`).
     */
    as?: "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "p" | "span";

    /** Text alignment. Defaults to the one around it. */
    align?: "left" | "center" | "right" | "justify";

    /** Shows the whole text bold. */
    bold?: boolean;

    /**
     * Reads basic markdown in `children`: `**bold**` or `__bold__`, `*italic*` or `_italic_`,
     * and `[links](/path)`. A backslash keeps a character as it is, e.g. `\*`.
     * Off by default, so text written by users (names, titles...) is always shown as it is.
     */
    markdown?: boolean;

    /** Id of the element, e.g. for `aria-labelledby`. */
    id?: string;

    /** Extra classes for the element. */
    className?: string;

    /** Inline styles for the element, e.g. a color only one text uses. */
    style?: CSSProperties;

    /** Text to show. */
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
 * <Typography variant="subtitle" style={{ color: "var(--backstage-color-error)" }}>Danger Zone</Typography>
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


// ---- Markdown ----

/** Characters a backslash keeps as they are. */
const ESCAPABLE = "\\*_[]()";

const isSpace = (char: string | undefined) => char === undefined || /\s/.test(char);
const isWordChar = (char: string | undefined) => char !== undefined && /[\p{L}\p{N}]/u.test(char);

/**
 * Whether `marker` at `i` can start an emphasis: not followed by a space, and an `_` not
 * in the middle of a word (so `oscar_gt_x` stays as it is).
 */
function canOpen(text: string, i: number, marker: string) {
    if (isSpace(text[i + marker.length])) return false;
    return marker[0] !== "_" || !isWordChar(text[i - 1]);
}

/** Whether `marker` at `i` can end an emphasis: the mirror of `canOpen`. */
function canClose(text: string, i: number, marker: string) {
    if (isSpace(text[i - 1])) return false;
    return marker[0] !== "_" || !isWordChar(text[i + marker.length]);
}

/** Position of the `marker` that ends an emphasis, searching from `from`, or -1. */
function findCloser(text: string, from: number, marker: string) {
    const char = marker[0];
    for (let i = from; i < text.length; i++) {
        if (text[i] === "\\") {
            i++;
            continue;
        }
        if (text[i] !== char) continue;

        let run = 1;
        while (run < 3 && text[i + run] === char) run++;

        if (run === 3) {
            // `***` closes two emphases: this one takes its last characters, the one nested inside the first ones
            const at = i + 3 - marker.length;
            if (canClose(text, at, marker)) return at;
        } else if (run === marker.length && canClose(text, i, marker)) {
            return i;
        }

        // Otherwise it's a nested emphasis of the other kind: skip it whole
        i += run - 1;
    }
    return -1;
}

/** Whether a link may lead to `href`: web, mail or a path of the app. Anything else stays as text. */
function isSafeHref(href: string) {
    return /^(https?:|mailto:)/i.test(href) || (href.startsWith("/") && !href.startsWith("//")) || href.startsWith("#");
}

/** The `[label](href)` starting at `start`, or `null` if there isn't a valid one. */
function matchLink(text: string, start: number) {
    let labelEnd = start + 1;
    while (labelEnd < text.length && text[labelEnd] !== "]") labelEnd += text[labelEnd] === "\\" ? 2 : 1;
    if (text[labelEnd + 1] !== "(") return null;

    const hrefEnd = text.indexOf(")", labelEnd + 2);
    if (hrefEnd === -1) return null;

    const label = text.slice(start + 1, labelEnd);
    const href = text.slice(labelEnd + 2, hrefEnd).trim();
    if (!label || !isSafeHref(href)) return null;

    return { label, href, end: hrefEnd + 1 };
}

/** Link of the app, or to another site (opened in a new tab). */
function renderLink(href: string, content: ReactNode, key: number) {
    if (href.startsWith("/")) return <Link key={key} href={href}>{content}</Link>;
    if (/^https?:/i.test(href)) return <a key={key} href={href} target="_blank" rel="noopener noreferrer">{content}</a>;
    return <a key={key} href={href}>{content}</a>;
}

/** Turns bold, italics and links into elements. Unclosed markers are kept as text. */
function parseMarkdown(text: string): ReactNode[] {
    const nodes: ReactNode[] = [];
    let plain = "";

    const push = (node: ReactNode) => {
        if (plain) nodes.push(plain);
        plain = "";
        nodes.push(node);
    };

    let i = 0;
    while (i < text.length) {
        const char = text[i];

        if (char === "\\" && ESCAPABLE.includes(text[i + 1])) {
            plain += text[i + 1];
            i += 2;
            continue;
        }

        if (char === "[") {
            const link = matchLink(text, i);
            if (link) {
                push(renderLink(link.href, parseMarkdown(link.label), nodes.length));
                i = link.end;
                continue;
            }
        }

        if (char === "*" || char === "_") {
            const marker = text[i + 1] === char ? char + char : char;
            // +1: an emphasis can't be empty
            const end = canOpen(text, i, marker) ? findCloser(text, i + marker.length + 1, marker) : -1;
            if (end !== -1) {
                const inner = parseMarkdown(text.slice(i + marker.length, end));
                push(marker.length === 2 ? <strong key={nodes.length}>{inner}</strong> : <em key={nodes.length}>{inner}</em>);
                i = end + marker.length;
                continue;
            }
        }

        plain += char;
        i++;
    }

    if (plain) nodes.push(plain);
    return nodes;
}
