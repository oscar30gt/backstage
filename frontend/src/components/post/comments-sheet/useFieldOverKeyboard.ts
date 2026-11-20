"use client";

import { type TouchEvent, useEffect, useState } from "react";

/** How much the visible screen has to shrink, in pixels, to count as the keyboard opening and not the toolbars moving. */
const KEYBOARD_MIN_HEIGHT = 150;

/** Whether it's an iPhone or iPad (which says it's a Mac, but has a touch screen). */
function isIOS() {
    return /iP(hone|ad|od)/.test(navigator.platform) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

/**
 * Focuses a field without the page moving. iOS Safari scrolls the page to show a field the
 * keyboard would cover, even a fixed one: moved far above the screen for an instant while it's
 * focused, there's nothing to scroll to. Elsewhere it's a plain focus.
 *
 * @example
 * focusInPlace(field.current);
 */
export function focusInPlace(field: HTMLElement | null) {
    if (!field) return;
    if (!isIOS()) {
        field.focus();
        return;
    }
    field.style.transform = "translateY(-2000px)";
    field.focus({ preventScroll: true });
    requestAnimationFrame(() => { field.style.removeProperty("transform"); });
}

/**
 * Hook that keeps a field fixed at the bottom of the screen above the on-screen keyboard,
 * without the page moving to show it.
 *
 * - `keyboard`: how much of the bottom of the screen the keyboard covers, in pixels (0 without
 *   it): how much shorter the visible screen (`visualViewport`) is than the tallest it's been at
 *   this width. Neither `100dvh` nor `window.innerHeight` tell it on iOS.
 * - `visibleBottom`: where the visible screen ends while the keyboard is open, in pixels from the
 *   top of the page's viewport (what `position: fixed` is placed in), `null` without it.
 * - `onTouchEnd`: for the field, so a tap focuses it with `focusInPlace` on iOS.
 * - `onFocus` / `onBlur`: for the field, so iOS can't scroll the page while it's focused.
 *
 * @example
 * const { keyboard, visibleBottom, ...handlers } = useFieldOverKeyboard();
 * <textarea {...handlers} />
 */
export function useFieldOverKeyboard() {

    const [keyboard, setKeyboard] = useState(0);
    const [visibleBottom, setVisibleBottom] = useState<number | null>(null);
    // Where the page was when the field was focused, kept until it's left
    const [heldAt, setHeldAt] = useState<number | null>(null);

    useEffect(() => {
        const viewport = window.visualViewport;
        if (!viewport) return;
        // Tallest the visible screen has been, at each width (turning the phone changes both)
        const tallest = new Map<number, number>();
        const measure = () => {
            const width = Math.round(viewport.width);
            const full = Math.max(tallest.get(width) ?? 0, viewport.height);
            tallest.set(width, full);
            const covered = Math.round(full - viewport.height);
            const open = covered >= KEYBOARD_MIN_HEIGHT;
            setKeyboard(open ? covered : 0);
            setVisibleBottom(open ? viewport.offsetTop + viewport.height : null);
        };
        measure();
        viewport.addEventListener("resize", measure);
        viewport.addEventListener("scroll", measure);
        return () => {
            viewport.removeEventListener("resize", measure);
            viewport.removeEventListener("scroll", measure);
        };
    }, []);

    // iOS may still scroll the page as the keyboard opens: it goes back at once
    useEffect(() => {
        if (heldAt === null) return;
        const hold = () => { if (window.scrollY !== heldAt) window.scrollTo(0, heldAt); };
        window.addEventListener("scroll", hold);
        return () => window.removeEventListener("scroll", hold);
    }, [heldAt]);

    function onTouchEnd(e: TouchEvent<HTMLElement>) {
        if (!isIOS() || e.currentTarget === document.activeElement) return;
        // Without the tap's own focus, which would scroll
        e.preventDefault();
        focusInPlace(e.currentTarget);
    }

    function onFocus() {
        if (isIOS()) setHeldAt(window.scrollY);
    }

    function onBlur() {
        setHeldAt(null);
    }

    return { keyboard, visibleBottom, onTouchEnd, onFocus, onBlur };
}
