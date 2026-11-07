import "./header.css";

/**
 * Props of `Header`.
 */
export interface HeaderProps {

    /**
     * What it shows, left to right: `HeaderLogo`, `HeaderButton`, `HeaderToggle`, `HeaderMenu`...
     * A `HeaderSpacer` pushes whatever comes after it to the right.
     */
    children?: React.ReactNode;
}

/**
 * Top bar of the page, with whatever the page puts in it. It's empty by default: pages that
 * show the logo place a `HeaderLogo` in it.
 *
 * @example
 * <Header>
 *     <HeaderLogo />
 *     <HeaderSpacer />
 *     <HeaderButton icon={Add01Icon} label="New post" onClick={openComposer} />
 *     <HeaderMenu label="More options">...</HeaderMenu>
 * </Header>
 */
export function Header({ children }: HeaderProps) {
    return <header className="backstage-header">{children}</header>;
}
