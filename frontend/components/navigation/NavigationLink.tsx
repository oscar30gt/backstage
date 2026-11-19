"use client";

import { type MouseEvent } from "react";

import { type IconShape } from "@/components/icon";
import { ListItem } from "@/components/list";

import { useNavigation } from "./navigationContext";

/**
 * Props for the `NavigationLink` component.
 */
export interface NavigationLinkProps {

    /**
     * Id of the page to open on top of the current one, see `NavigationView`'s `pages`.
     */
    to: string;

    /**
     * Text of the row.
     */
    children: string;

    /**
     * Icon shown before the text.
     */
    icon?: IconShape;

    /**
     * Shows an arrow at the end. Defaults to `true`.
     */
    chevron?: boolean;
}

/**
 * `ListItem` that opens a page of the `NavigationView` it's in, on top of the current one.
 * It's a plain link, so it can also be opened in a new tab. In a sidebar, the one of the page
 * shown next to it is highlighted.
 *
 * @example
 * <NavigationLink to="account" icon={UserIcon}>Account</NavigationLink>
 */
export function NavigationLink({ to, children, icon, chevron = true }: NavigationLinkProps) {

    const { hrefTo, open, isShownNext } = useNavigation();

    // A plain click opens the page in place; with a modifier key the browser handles it (new tab...)
    function onClick(e: MouseEvent<HTMLElement>) {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        open(to);
    }

    // No prefetch: it's the same page, there's nothing to load
    return <ListItem href={hrefTo(to)} prefetch={false} onClick={onClick} icon={icon} chevron={chevron} current={isShownNext(to)}>{children}</ListItem>;
}
