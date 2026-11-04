'use client';

import Link from "next/link";
import { AnchorHTMLAttributes, ButtonHTMLAttributes, MouseEvent, Ref } from "react";
import { bounce } from "../../animation/bounce";
import { Icon, IconShape } from "../../icons/icon";
import "./headerButton.css";

/**
 * Props of `HeaderButton`. Any other button attribute (`aria-*`, `id`, `style`...) is passed
 * on to the element, so behaviors can be added on top of it (see `HeaderToggle`, `HeaderMenu`).
 */
export interface HeaderButtonProps extends Omit<ButtonHTMLAttributes<HTMLElement>, "children" | "type"> {

    /** Icon to show, e.g. `Add01Icon`. */
    icon: IconShape;

    /** Shows `icon` filled. Only looks right on single closed shapes (star, heart...), see `Icon`. */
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
 * <HeaderButton icon={Add01Icon} label="New post" onClick={openComposer} />
 * <HeaderButton icon={Settings02Icon} label="Settings" href="/settings" />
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

    const content = <Icon icon={icon} filled={filled} />;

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
