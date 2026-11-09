"use client";

import "./avatar.css";

import { type CSSProperties, useState } from "react";

import { Skeleton } from "@/components/skeleton";
import { type UserRes } from "@/lib/api/types";

/**
 * Props for the `Avatar` component.
 */
export interface AvatarProps {

    /**
     * User whose picture is shown, `null` for no user (e.g. logged out), or `undefined` while
     * it's loading.
     */
    user: UserRes | null | undefined;
}

/**
 * Gradient picked from a username (FNV-1a hash), so each user always gets the same one:
 * the first hue, how far the second one is from it, and the angle.
 */
function gradientOf(username: string) {
    let hash = 0x811c9dc5;
    for (const char of username) hash = Math.imul(hash ^ char.codePointAt(0)!, 0x01000193) >>> 0;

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
 * - Without photo, or if it doesn't load: their initial on a gradient picked from the username.
 * - A shimmering circle while the user is loading (`undefined`).
 * - An empty dashed circle when there's no user (`null`).
 *
 * It's a square, 3rem wide by default: its size comes from CSS, setting the `width` of
 * `.backstage-avatar` (the height follows, and so does the initial).
 *
 * It's not a link: wrap it in one when it should lead somewhere.
 *
 * @example
 * <Avatar user={profile} />
 * <Link href="/login" aria-label="Log in"><Avatar user={null} /></Link>
 * // In the page's CSS
 * .identity .backstage-avatar { width: 6rem; }
 */
export function Avatar({ user }: AvatarProps) {

    // Photos already shown, and those that couldn't be (broken link): the initial stays then
    const [loadedSrc, setLoadedSrc] = useState<string>();
    const [brokenSrc, setBrokenSrc] = useState<string>();

    if (user === undefined) return <Skeleton radius="full" className="backstage-avatar" />;
    if (user === null) return <div className="backstage-avatar" data-state="empty" aria-hidden="true" />;

    const picture = user.avatarUrl && user.avatarUrl !== brokenSrc ? user.avatarUrl : null;
    const loaded = picture !== null && picture === loadedSrc;
    const initial = (user.name?.trim() || user.username || "?").charAt(0).toUpperCase();

    return (
        <div
            className="backstage-avatar"
            data-state={loaded ? "picture" : "initial"}
            role="img"
            aria-label={user.name}
            style={loaded ? undefined : gradientOf(user.username ?? "")}
        >
            {!loaded && <span aria-hidden="true">{initial}</span>}
            {/* Decorative: the circle itself carries the name. Hidden until it loads, over the initial */}
            {picture && <img
                src={picture}
                alt=""
                onLoad={() => setLoadedSrc(picture)}
                onError={() => setBrokenSrc(picture)}
                // It may finish before React listens (cached, or before hydration)
                ref={(img) => {
                    if (!img?.complete) return;
                    if (img.naturalWidth > 0) setLoadedSrc(picture);
                    else setBrokenSrc(picture);
                }}
            />}
        </div>
    );
}
