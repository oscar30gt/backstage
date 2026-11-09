import "./header.css";

import { type ReactNode } from "react";

/**
 * Props for the `Header` component.
 */
export interface HeaderProps {

    /**
     * What it shows, left to right: `HeaderLogo`, `IconButton`, `HeaderToggle`, `HeaderMenu`...
     * A `HeaderSpacer` pushes whatever comes after it to the right.
     */
    children?: ReactNode;

    /**
     * Extra classes, e.g. to lay it over a page's banner.
     */
    className?: string;
}

/**
 * Top bar of the page, with whatever the page puts in it. It's empty by default: pages that
 * show the logo place a `HeaderLogo` in it.
 *
 * @example
 * <Header>
 *     <HeaderLogo />
 *     <HeaderSpacer />
 *     <IconButton icon={Add01Icon} label="New post" onClick={openComposer} />
 *     <HeaderMenu label="More options">...</HeaderMenu>
 * </Header>
 */
export function Header({ children, className = "" }: HeaderProps) {

    return <header className={`backstage-header ${className}`.trim()}>{children}</header>;
}
