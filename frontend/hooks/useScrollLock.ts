import { useLayoutEffect } from "react";

/**
 * Hook that stops the page from scrolling while the component that calls it is shown, e.g. a modal.
 * The page keeps where it was scrolled to, and the space of its scrollbar (if it has one),
 * so nothing moves.
 *
 * @example
 * useScrollLock();
 */
export function useScrollLock() {

    useLayoutEffect(() => {
        const root = document.documentElement;
        const { overflow, scrollbarGutter } = root.style;

        // Only a scrollbar that takes space is kept: reserving it on a page without one would
        // narrow it
        const hasScrollbar = window.innerWidth > root.clientWidth;
        root.style.overflow = "hidden";
        if (hasScrollbar) root.style.scrollbarGutter = "stable";

        return () => {
            root.style.overflow = overflow;
            root.style.scrollbarGutter = scrollbarGutter;
        };
    }, []);
}
