"use client";

import { useSyncExternalStore } from "react";

/**
 * Screens wide enough for the desktop layout. The same breakpoint as the stylesheets'
 * `@media (width >= 48rem)` (see layout.css).
 */
export const DESKTOP_QUERY = "(width >= 48rem)";

/** Calls `onChange` whenever the screen crosses the breakpoint, until the returned function is called. */
function subscribe(onChange: () => void) {
    const query = window.matchMedia(DESKTOP_QUERY);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
}

/**
 * Hook that tells whether the screen is wide enough for the desktop layout, following it as the
 * window is resized. `false` on the server and while hydrating, so the mobile layout renders first.
 *
 * Prefer the stylesheets' media query: this is only for what CSS can't change, e.g. a different
 * structure.
 *
 * @example
 * const desktop = useIsDesktop();
 */
export function useIsDesktop(): boolean {
    return useSyncExternalStore(subscribe, () => window.matchMedia(DESKTOP_QUERY).matches, () => false);
}
