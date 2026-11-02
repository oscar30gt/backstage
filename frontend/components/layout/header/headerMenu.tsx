import { ReactNode } from "react";
import { Menu } from "../../menu/menu";
import { HeaderButton } from "./headerButton";

/**
 * Props of `HeaderMenu`.
 */
export interface HeaderMenuProps {

    /** Name of the menu. There's no visible text, so it's read by assistive tech and shown as a tooltip. */
    label: string;

    /** The `Menu.Item`s, top to bottom. */
    children: ReactNode;

    /** Tabler icon of the button. Defaults to `"dots"`. */
    icon?: string;

    /** Which edge of the button the menu lines up with: `"end"` (the default) opens leftwards, `"start"` rightwards. */
    align?: "start" | "end";

    /** Greys it out and stops it from being opened. */
    disabled?: boolean;

    /** Extra classes for the wrapper. */
    className?: string;
}

/**
 * `HeaderButton` that opens a `Menu` below it, and stays lit while it's open.
 *
 * @example
 * <HeaderMenu label="More options">
 *     <Menu.Item icon="sent" onSelect={share}>Share Profile</Menu.Item>
 *     <Menu.Item icon="unavailable" onSelect={block}>Block @oscargt</Menu.Item>
 * </HeaderMenu>
 */
export function HeaderMenu({ label, children, icon = "ellipsis", align = "end", disabled = false, className = "" }: HeaderMenuProps) {

    return <Menu.Root className={className}>
        <Menu.Trigger>
            <HeaderButton icon={icon} label={label} disabled={disabled} />
        </Menu.Trigger>
        <Menu.Content align={align}>{children}</Menu.Content>
    </Menu.Root>;
}
