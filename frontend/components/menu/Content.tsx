"use client";

import "./menuContent.css";

import { type KeyboardEvent, type ReactNode, useEffect, useRef } from "react";

import { useMenu } from "./menuContext";

/**
 * Props for the `Menu.Content` component.
 */
export interface MenuContentProps {

    /**
     * The `Menu.Item`s, top to bottom.
     */
    children: ReactNode;

    /**
     * Which edge of the trigger it lines up with: `"end"` (the default) opens leftwards, `"start"` rightwards.
     */
    align?: "start" | "end";

    /**
     * Extra classes for the panel.
     */
    className?: string;
}

/**
 * Frosted panel with the menu's items, right under the trigger. It's only rendered while
 * open, and focuses its first item when it opens. From the keyboard, the arrows, Home and End
 * move between the items, Escape closes it and Tab closes it moving on.
 */
export function MenuContent({ children, align = "end", className = "" }: MenuContentProps) {

    const { open, setOpen, close, triggerId, contentId } = useMenu("Menu.Content");
    const contentRef = useRef<HTMLDivElement>(null);

    /** The items that can be picked, top to bottom. */
    function items() {
        return [...contentRef.current?.querySelectorAll<HTMLElement>("[role=menuitem]:not(:disabled)") ?? []];
    }

    useEffect(() => {
        if (open) items()[0]?.focus();
    }, [open]);

    function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        const all = items();
        const index = all.indexOf(document.activeElement as HTMLElement);

        const next = {
            ArrowDown: all[(index + 1) % all.length],
            ArrowUp: all[(index <= 0 ? all.length : index) - 1],
            Home: all[0],
            End: all[all.length - 1],
        }[event.key];

        if (next) {
            event.preventDefault();
            next.focus();
        } else if (event.key === "Escape") {
            event.preventDefault();
            close();
        } else if (event.key === "Tab") {
            // Lets the focus move on as usual
            setOpen(false);
        }
    }

    if (!open) return null;

    return (
        <div
            ref={contentRef}
            id={contentId}
            role="menu"
            aria-labelledby={triggerId}
            className={`backstage-glass backstage-menu-content ${className}`.trim()}
            data-align={align}
            onKeyDown={onKeyDown}
        >
            {children}
        </div>
    );
}
