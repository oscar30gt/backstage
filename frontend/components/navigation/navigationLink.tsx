'use client';

import { IconShape } from "../icon";
import { ListItem } from "../list/listItem";
import { useNavigation } from "./navigationContext";

/**
 * Props of `NavigationLink`.
 */
export interface NavigationLinkProps {

    /** Id of the page to open on top of the current one, see `NavigationView`'s `pages`. */
    to: string;

    /** Text of the row. */
    children: string;

    /** Icon shown before the text. */
    icon?: IconShape;

    /** Shows an arrow at the end. Defaults to `true`. */
    chevron?: boolean;
}

/**
 * `ListItem` that opens a page of the `NavigationView` it's in, on top of the current one.
 * It's a plain link, so it can also be opened in a new tab.
 *
 * @example
 * <NavigationLink to="account" icon={UserIcon}>Account</NavigationLink>
 */
export function NavigationLink({ to, children, icon, chevron = true }: NavigationLinkProps) {

    const { hrefTo } = useNavigation();

    return <ListItem href={hrefTo(to)} icon={icon} chevron={chevron}>{children}</ListItem>;
}
