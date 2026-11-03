'use client';

import { useState } from "react";
import { UserProfile } from "../lib/users";
import "./avatar.css";

/**
 * Props of `Avatar`.
 */
export interface AvatarProps {

    /** User whose picture is shown, or `null` for no user (e.g. logged out, or still loading). */
    user: UserProfile | null;

    /** Diameter: 2rem, 3rem (the default), 6rem or 9rem. */
    size?: "xlarge" | "large" | "medium" | "small";
}

/**
 * Round user picture. It makes no requests: pass the profile the page already has
 * (e.g. the author that comes with a comment).
 * - Their photo, if they have one.
 * - Without photo (or if it doesn't load): a gray silhouette, the same for every user.
 * - An empty dashed circle when there's no user (`null`).
 *
 * It's not a link: wrap it in one when it should lead somewhere.
 *
 * @example
 * <Avatar user={profile} size="large" />
 * <Link href="/login" aria-label="Log in"><Avatar user={null} /></Link>
 */
export function Avatar({ user, size = "medium" }: AvatarProps) {

    // The photo couldn't be shown (broken link): the silhouette takes its place
    const [brokenSrc, setBrokenSrc] = useState<string>();

    const common = { className: "backstage-avatar", "data-size": size };

    if (!user) return <div {...common} data-state="empty" aria-hidden="true" />;

    if (user.avatarUrl && user.avatarUrl !== brokenSrc) {
        return <div {...common} data-state="picture" role="img" aria-label={user.name}>
            {/* Decorative: the circle itself carries the name */}
            <img src={user.avatarUrl} alt="" onError={() => setBrokenSrc(user.avatarUrl!)} />
        </div>;
    }

    return <div {...common} data-state="silhouette" role="img" aria-label={user.name}>
        {/* Head and shoulders. The circle's overflow cuts the shoulders at the bottom */}
        <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="40" r="19" />
            <ellipse cx="50" cy="100" rx="34" ry="27" />
        </svg>
    </div>;
}