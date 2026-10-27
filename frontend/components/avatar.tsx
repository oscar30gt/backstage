import { CSSProperties } from "react";
import Link from "next/link";
import "./avatar.css";

/** Props of {@link Avatar}. */
export interface AvatarProps {
    /**
     * Name of the user. Without a picture, its first letter is shown on a vibrant background,
     * always the same color for the same name. Without name or picture, the avatar is an
     * empty dashed circle.
     */
    name?: string;
    /** Picture of the user. Takes the place of the initial. */
    src?: string | null;
    /** Makes it a link to this page. Without it, clicking does nothing. */
    href?: string;
    /** Accessible name when there's no `name`, e.g. "Log in". */
    label?: string;
    /** Extra classes for the circle. */
    className?: string;
}

/** Hue (0 to 359) picked from a name, so each user keeps their color. */
function hueOf(name: string) {
    let hash = 0;
    for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) % 360;
    return hash;
}

/**
 * Round user picture: their photo, the first letter of their name on a vibrant color,
 * or an empty dashed circle when there's no user (e.g. logged out).
 *
 * @example
 * <Avatar href="/login" label="Log in" />
 * <Avatar name="Óscar Grimal" src={profile.avatar} />
 */
export function Avatar({ name, src, href, label, className = "" }: AvatarProps) {
    const initial = name?.trim().charAt(0).toUpperCase();
    const empty = !src && !initial;

    const props = {
        className: `backstage-avatar ${className}`.trim(),
        "data-empty": empty ? "" : undefined,
        // The color comes from the name, the CSS turns the hue into a vibrant background
        style: initial ? { "--avatar-hue": hueOf(name) } as CSSProperties : undefined,
    };
    const content = src
        // Decorative: the circle itself carries the name
        ? <img src={src} alt="" />
        : initial && <span aria-hidden="true">{initial}</span>;

    if (href) {
        return <Link href={href} aria-label={name ?? label} {...props}>{content}</Link>;
    }
    return <div role="img" aria-label={name ?? label} {...props}>{content}</div>;
}
