"use client";

import "./menuItem.css";

import { Icon, type IconShape } from "@/components/icon";
import { Typography } from "@/components/typography";

import { useMenu } from "./menuContext";

/**
 * Props for the `Menu.Item` component.
 */
export interface MenuItemProps {

    /**
     * Text of the item.
     */
    children: string;

    /**
     * Icon shown before the text, e.g. `SendIcon`.
     */
    icon?: IconShape;

    /**
     * Called when picked. The menu closes first.
     */
    onSelect?: () => void;

    /**
     * Greys it out, and it can't be picked or reached with the arrows.
     */
    disabled?: boolean;
}

/**
 * One action of a `Menu.Content`.
 */
export function MenuItem({ children, icon, onSelect, disabled = false }: MenuItemProps) {

    const { close } = useMenu("Menu.Item");

    return (
        <button
            type="button"
            role="menuitem"
            // Reached with the arrows, not with Tab
            tabIndex={-1}
            className="backstage-menu-item"
            disabled={disabled}
            onClick={() => { close(); onSelect?.(); }}
        >
            {icon && <Icon icon={icon} />}
            <Typography variant="label">{children}</Typography>
        </button>
    );
}
