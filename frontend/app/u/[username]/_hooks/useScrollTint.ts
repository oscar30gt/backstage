import { useEffect, useState } from "react";

import { themeColor } from "@/lib/themeColor";

/** How much black is mixed in once scrolled one screen down, in %. It stays there further down. */
const MAX_BLACK = 50;

/**
 * Hook that tints the page background with a picture's theme color (`themeColor`), and darkens
 * it as the page scrolls: the plain color at the top, mixed with `MAX_BLACK`% black once
 * scrolled one screen height down. The color is also set on the body as
 * `--backstage-page-background`, for what has to blend into it (e.g. a fade).
 *
 * Without a picture, or until its color is read (or if it can't be), the background stays as
 * it is. It's put back when the component unmounts.
 *
 * @param pictureUrl picture to take the color from, e.g. the profile's avatar.
 *
 * @example
 * useScrollTint(profile?.avatarUrl);
 */
export function useScrollTint(pictureUrl: string | null | undefined) {

    const [color, setColor] = useState<string | null>(null);

    useEffect(() => {
        if (!pictureUrl) {
            setColor(null);
            return;
        }
        let current = true;
        themeColor(pictureUrl).then((read) => { if (current) setColor(read); });
        return () => { current = false; };
    }, [pictureUrl]);

    useEffect(() => {
        if (!color) return;
        const body = document.body;

        // At most one repaint per frame, however many scroll events arrive
        let frame = 0;
        function paint() {
            frame = 0;
            const black = Math.min(window.scrollY / window.innerHeight, 1) * MAX_BLACK;
            const tint = `color-mix(in srgb, ${color}, black ${black.toFixed(1)}%)`;
            body.style.backgroundColor = tint;
            body.style.setProperty("--backstage-page-background", tint);
        }
        function schedule() {
            if (!frame) frame = requestAnimationFrame(paint);
        }

        paint();
        window.addEventListener("scroll", schedule, { passive: true });
        // The screen height is the scale, so a resize changes the mix too
        window.addEventListener("resize", schedule, { passive: true });
        return () => {
            window.removeEventListener("scroll", schedule);
            window.removeEventListener("resize", schedule);
            cancelAnimationFrame(frame);
            body.style.backgroundColor = "";
            body.style.removeProperty("--backstage-page-background");
        };
    }, [color]);
}
