'use client';

import Link from "next/link";
import { AnchorHTMLAttributes, ButtonHTMLAttributes, createElement, MouseEvent, Ref } from "react";
import { bounce } from "../../animation/bounce";
import { FILLED_ICONS } from "../../icons/filledIcons";
import "./headerButton.css";

/**
 * Props of `HeaderButton`. Any other button attribute (`aria-*`, `id`, `style`...) is passed
 * on to the element, so behaviors can be added on top of it (see `HeaderToggle`, `HeaderMenu`).
 */
export interface HeaderButtonProps extends Omit<ButtonHTMLAttributes<HTMLElement>, "children" | "type"> {

    /** Hugeicons icon (stroke rounded), e.g. `"add-01"`. */
    icon: string;

    /**
     * Shows `icon` filled. Only for the icons listed in `FILLED_ICONS` (e.g. `star`): the others
     * stay as outlines. Those are drawn from their shapes instead of the webfont, filled or not.
     */
    filled?: boolean;

    /** What it does. There's no visible text, so it's read by assistive tech and shown as a tooltip. */
    label: string;

    /** When set, renders a link that navigates here instead of a `<button>`. */
    href?: string;

    /** The rendered `<button>` or `<a>`. */
    ref?: Ref<HTMLElement>;
}

/**
 * Icon-only button for the `Header`, and the base of every other header button: just the icon,
 * with a soft background on hover. It shrinks while pressed and bounces on every click, like a
 * genre bubble when picked. It lights up while `aria-expanded` (its menu is open) and takes
 * the `--header-button-accent` color while `aria-pressed`.
 *
 * Renders a `<button>`, or a link when `href` is given.
 *
 * @example
 * <HeaderButton icon="add-01" label="New post" onClick={openComposer} />
 * <HeaderButton icon="settings-02" label="Settings" href="/settings" />
 */
export function HeaderButton({ icon, filled = false, label, href, disabled = false, className = "", onClick, ref, ...rest }: HeaderButtonProps) {

    const props = {
        ...rest,
        ref,
        className: `backstage-header-button ${className}`.trim(),
        "aria-label": label,
        title: label,
        onClick(event: MouseEvent<HTMLElement>) {
            bounce(event.currentTarget);
            onClick?.(event);
        },
    };

    // Icons that can be filled are drawn from their shapes both ways, so filling them changes
    // nothing else (the webfont draws some slightly differently)
    const shapes = FILLED_ICONS[icon];
    const content = shapes
        ? <svg className="backstage-header-button-svg" viewBox="0 0 24 24" aria-hidden="true">
            {shapes.map(([tag, attributes]) => createElement(tag, { ...attributes, fill: filled ? "currentColor" : "none" }))}
        </svg>
        : <i className={`hgi hgi-stroke hgi-rounded hgi-${icon}`} aria-hidden="true" />;

    // A link can't be disabled, so a disabled one is rendered as a disabled button
    if (href && !disabled) {
        return <Link href={href} {...props as AnchorHTMLAttributes<HTMLAnchorElement> & { ref?: Ref<HTMLAnchorElement> }}>
            {content}
        </Link>;
    }

    return <button type="button" disabled={disabled} {...props as ButtonHTMLAttributes<HTMLButtonElement> & { ref?: Ref<HTMLButtonElement> }}>
        {content}
    </button>;
}
