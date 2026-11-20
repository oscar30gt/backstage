"use client";

import "./iconButton.css";

import Link from "next/link";
import { type AnchorHTMLAttributes, type ButtonHTMLAttributes, type Ref } from "react";

import { Icon, type IconShape } from "@/components/icon";

/**
 * Props for the `IconButton` component. Any other button attribute (`aria-*`, `id`, `style`...) is passed
 * on to the element, so behaviors can be added on top of it (see `HeaderToggle`, `HeaderMenu`).
 */
export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLElement>, "children" | "type"> {

    /**
     * Icon to show, e.g. `Add01Icon`.
     */
    icon: IconShape;

    /**
     * Shows `icon` filled. Only looks right on single closed shapes (star, heart...), see `Icon`.
     */
    filled?: boolean;

    /**
     * What it does. There's no visible text, so it's read by assistive tech and shown as a tooltip.
     */
    label: string;

    /**
     * When set, renders a link that navigates here instead of a `<button>`.
     */
    href?: string;

    /**
     * The rendered `<button>` or `<a>`.
     */
    ref?: Ref<HTMLElement>;
}

/**
 * Icon-only button, used in the `Header` and anywhere a small action needs no text: just the
 * icon, with a soft background on hover. It shrinks while pressed and springs back past its size
 * when released, so it bounces on every click. It lights up while `aria-expanded` (its menu is
 * open) and takes the `--icon-button-accent` color while `aria-pressed`.
 *
 * Renders a `<button>`, or a link when `href` is given.
 *
 * @example
 * <IconButton icon={Add01Icon} label="New post" onClick={openComposer} />
 * <IconButton icon={Settings02Icon} label="Settings" href="/settings" />
 */
export function IconButton({ icon, filled = false, label, href, disabled = false, className = "", ref, ...rest }: IconButtonProps) {

    const props = {
        ...rest,
        ref,
        className: `backstage-icon-button ${className}`.trim(),
        "aria-label": label,
        title: label,
    };

    const content = <Icon icon={icon} filled={filled} />;

    // A link can't be disabled, so a disabled one is rendered as a disabled button
    if (href && !disabled) return <Link href={href} {...props as AnchorHTMLAttributes<HTMLAnchorElement> & { ref?: Ref<HTMLAnchorElement> }}>
        {content}
    </Link>;

    return (
        <button type="button" disabled={disabled} {...props as ButtonHTMLAttributes<HTMLButtonElement> & { ref?: Ref<HTMLButtonElement> }}>
            {content}
        </button>
    );
}
