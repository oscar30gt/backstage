'use client';

import { CSSProperties, useState } from "react";
import { UserProfile } from "../lib/users";
import "./avatar.css";

/**
 * Props of `Avatar`.
 */
export interface AvatarProps {

    /** User whose picture is shown, or `null` for no user (e.g. logged out, or still loading). */
    user: UserProfile | null;

    /** Diameter: 2rem, 3rem (the default) or 6rem. */
    size?: "large" | "medium" | "small";
}

/**
 * Gradient picked from a username (FNV-1a hash), so each user always gets the same one:
 * the first hue, how far the second one is from it, and the angle.
 */
function gradientOf(username?: string | null) {
    const safeUsername = username || ""; // Si es null o undefined, usa ""
    let hash = 0x811c9dc5;
    for (const char of safeUsername) hash = Math.imul(hash ^ char.codePointAt(0)!, 0x01000193) >>> 0;

    const hue = hash % 360;
    return {
        "--avatar-hue-1": hue,
        "--avatar-hue-2": hue + 40 + (hash >>> 9) % 80,
        "--avatar-angle": `${(hash >>> 17) % 360}deg`,
    } as CSSProperties;
}

/**
 * Round user picture. It makes no requests: pass the profile the page already has
 * (e.g. the author that comes with a comment).
 * - Their photo, if they have one.
 * - Without photo: the first letter of their name on a gradient, always the same for that user.
 * - An empty dashed circle when there's no user (`null`).
 *
 * It's not a link: wrap it in one when it should lead somewhere.
 *
 * @example
 * <Avatar user={profile} size="large" />
 * <Link href="/login" aria-label="Log in"><Avatar user={null} /></Link>
 */
export function Avatar({ user, size = "medium" }: AvatarProps) {

    // The photo couldn't be shown (broken link): the gradient takes its place
    const [brokenSrc, setBrokenSrc] = useState<string>();

    const common = { className: "backstage-avatar", "data-size": size };

    if (!user) return <div {...common} data-state="empty" aria-hidden="true" />;

    if (user.avatarUrl && user.avatarUrl !== brokenSrc) {
        return <div {...common} data-state="picture" role="img" aria-label={user.name}>
            {/* Decorative: the circle itself carries the name */}
            <img src={user.avatarUrl} alt="" onError={() => setBrokenSrc(user.avatarUrl!)} />
        </div>;
    }

    const initial = (user.name?.trim() || user.username || "?").charAt(0).toUpperCase();
    return <div {...common} data-state="initial" role="img" aria-label={user.name} style={gradientOf(user.username)}>
        <span aria-hidden="true">{initial}</span>
    </div>;
}
