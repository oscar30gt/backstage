"use client";

import "./menuRoot.css";

import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";

import { type MenuState, MenuContext } from "./menuContext";

/**
 * Props for the `Menu.Root` component.
 */
export interface MenuRootProps {

    /**
     * A `Menu.Trigger` and a `Menu.Content`.
     */
    children: ReactNode;

    /**
     * Extra classes for the wrapper.
     */
    className?: string;
}

/**
 * Holds a menu's state and wraps its parts, so the content opens right under the trigger.
 * It closes on any press outside the trigger and the content.
 */
export function MenuRoot({ children, className = "" }: MenuRootProps) {

    const [open, setOpen] = useState(false);
    const triggerRef = useRef<HTMLElement>(null);
    const triggerId = useId();
    const contentId = useId();

    // While open, close on any press outside
    useEffect(() => {
        if (!open) return;

        function onPointerDown(event: PointerEvent) {
            const target = event.target as Node;
            const content = document.getElementById(contentId);
            if (!triggerRef.current?.contains(target) && !content?.contains(target)) setOpen(false);
        }
        document.addEventListener("pointerdown", onPointerDown);
        return () => document.removeEventListener("pointerdown", onPointerDown);
    }, [open, contentId]);

    const menu = useMemo<MenuState>(() => ({
        open,
        setOpen,
        close() {
            setOpen(false);
            triggerRef.current?.focus();
        },
        triggerRef,
        triggerId,
        contentId,
    }), [open, triggerId, contentId]);

    return (
        <MenuContext value={menu}>
            <div className={`backstage-menu ${className}`.trim()}>
                {children}
            </div>
        </MenuContext>
    );
}
