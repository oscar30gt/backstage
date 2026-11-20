"use client";

import { createContext, useContext } from "react";

/**
 * What a page inside a `NavigationView` can do. Each page gets its own, so links are always
 * relative to the page they're in (also while it's sliding out).
 */
export interface Navigation {

    /**
     * Ids of the pages from the root (not included) to this one, e.g. `["account", "password"]`.
     */
    path: string[];

    /**
     * Link to the page `id` opened on top of this one.
     */
    hrefTo: (id: string) => string;

    /**
     * Opens the page `id` on top of this one.
     */
    open: (id: string) => void;

    /**
     * Whether the page `id` opened from this one is shown next to it: only for the root page,
     * while it's a sidebar (see `NavigationView`'s `sidebarDefault`).
     */
    isShownNext: (id: string) => boolean;

    /**
     * Goes back to the page under this one, or leaves the view from the root.
     */
    back: () => void;
}

/** Shares a page's `Navigation` with what's inside it, see `useNavigation`. */
export const NavigationContext = createContext<Navigation | null>(null);

/**
 * Hook that gives the navigation of the page it's used in. Only inside a `NavigationView`.
 *
 * @example
 * const { hrefTo, back } = useNavigation();
 */
export function useNavigation(): Navigation {
    const navigation = useContext(NavigationContext);
    if (!navigation) throw new Error("useNavigation must be used inside a NavigationView");
    return navigation;
}
