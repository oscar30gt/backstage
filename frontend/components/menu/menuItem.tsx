'use client';

import { ReactNode } from "react";
import { useMenu } from "./menuContext";
import "./menuItem.css";

/**
 * Props of `Menu.Item`.
 */
export interface MenuItemProps {

    /** Text of the item. */
    children: ReactNode;

    /** Hugeicons icon (stroke rounded) shown before the text, e.g. `"sent"`. */
    icon?: string;

    /** Called when picked. The menu closes first. */
    onSelect?: () => void;

    /** Greys it out, and it can't be picked or reached with the arrows. */
    disabled?: boolean;
}

/**
 * One action of a `Menu.Content`.
 */
export function MenuItem({ children, icon, onSelect, disabled = false }: MenuItemProps) {

    const { close } = useMenu("Menu.Item");

    return <button
        type="button"
        role="menuitem"
        // Reached with the arrows, not with Tab
        tabIndex={-1}
        className="backstage-menu-item"
        disabled={disabled}
        onClick={() => { close(); onSelect?.(); }}
    >
        {icon && <i className={`hgi hgi-stroke hgi-rounded hgi-${icon}`} aria-hidden="true" />}
        <span>{children}</span>
    </button>;
}
