import "./listItem.css";

import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import Link from "next/link";
import { type MouseEvent } from "react";

import { Icon, type IconShape } from "@/components/icon";
import { Typography } from "@/components/typography";

/**
 * Props for the `ListItem` component.
 */
export interface ListItemProps {

    /**
     * Text of the row.
     */
    children: string;

    /**
     * Icon shown before the text, e.g. `UserIcon`.
     */
    icon?: IconShape;

    /**
     * When set, the row is a link that navigates here.
     */
    href?: string;

    /**
     * Whether Next.js loads the link's page ahead of time. Defaults to Next.js' own default.
     */
    prefetch?: boolean;

    /**
     * Called when clicked. On a link, `preventDefault` stops it from navigating.
     */
    onClick?: (e: MouseEvent<HTMLElement>) => void;

    /**
     * Shows an arrow at the end, for rows that open something.
     */
    chevron?: boolean;

    /**
     * Marks it as the page that's open, e.g. in a sidebar (`aria-current`). Only styled where
     * it's used, e.g. by `NavigationView`.
     */
    current?: boolean;

    /**
     * Red, for actions like logging out or deleting.
     */
    destructive?: boolean;

    /**
     * Greys it out and stops it from being clicked.
     */
    disabled?: boolean;
}

/**
 * Row of a list, like the ones in the settings: an icon, the text and, optionally, an arrow.
 * Rows next to each other are split by a thin line.
 *
 * Renders a link when `href` is given, a `<button>` otherwise.
 *
 * @example
 * <ListItem icon={UserIcon} href="/u/oscar" chevron>Profile</ListItem>
 * <ListItem icon={Logout01Icon} destructive onClick={logOut}>Log Out</ListItem>
 */
export function ListItem({ children, icon, href, prefetch, onClick, chevron = false, current = false, destructive = false, disabled = false }: ListItemProps) {

    const props = {
        className: "backstage-list-item",
        "aria-current": current ? "page" as const : undefined,
        "data-destructive": destructive || undefined,
        onClick,
    };

    const content = <>
        {icon && <Icon icon={icon} />}
        <Typography variant="label" className="list-item-label">{children}</Typography>
        {chevron && <Icon icon={ArrowRight01Icon} size="s" />}
    </>;

    // A link can't be disabled, so a disabled one is rendered as a disabled button
    if (href && !disabled) return <Link href={href} prefetch={prefetch} {...props}>{content}</Link>;

    return <button type="button" disabled={disabled} {...props}>{content}</button>;
}
