import { EllipsisIcon } from "@hugeicons/core-free-icons";
import { type ReactNode } from "react";

import { IconButton } from "@/components/buttons";
import { type IconShape } from "@/components/icon";
import { Menu } from "@/components/menu";

/**
 * Props for the `HeaderMenu` component.
 */
export interface HeaderMenuProps {

    /**
     * Name of the menu. There's no visible text, so it's read by assistive tech and shown as a tooltip.
     */
    label: string;

    /**
     * The `Menu.Item`s, top to bottom.
     */
    children: ReactNode;

    /**
     * Icon of the button. Defaults to `EllipsisIcon`.
     */
    icon?: IconShape;

    /**
     * Which edge of the button the menu lines up with: `"end"` (the default) opens leftwards, `"start"` rightwards.
     */
    align?: "start" | "end";

    /**
     * Greys it out and stops it from being opened.
     */
    disabled?: boolean;

    /**
     * Extra classes for the wrapper.
     */
    className?: string;
}

/**
 * `IconButton` that opens a `Menu` below it, and stays lit while it's open.
 *
 * @example
 * <HeaderMenu label="More options">
 *     <Menu.Item icon={SentIcon} onSelect={share}>Share Profile</Menu.Item>
 *     <Menu.Item icon={UnavailableIcon} onSelect={block}>Block @oscargt</Menu.Item>
 * </HeaderMenu>
 */
export function HeaderMenu({ label, children, icon = EllipsisIcon, align = "end", disabled = false, className = "" }: HeaderMenuProps) {

    return (
        <Menu.Root className={className}>
            <Menu.Trigger>
                <IconButton icon={icon} label={label} disabled={disabled} />
            </Menu.Trigger>
            <Menu.Content align={align}>{children}</Menu.Content>
        </Menu.Root>
    );
}
