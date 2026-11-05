import "./header.css";
import { HeaderLogo } from "./headerLogo";

/**
 * Props of `Header`.
 */
export interface HeaderProps {

    /** Buttons on the right, left to right: `HeaderButton`, `HeaderToggle` or `HeaderMenu`. */
    children?: React.ReactNode;
}

/**
 * Top bar of the page: the logo on the left and the page's buttons on the right.
 *
 * @example
 * <Header>
 *     <HeaderButton icon={Add01Icon} label="New post" onClick={openComposer} />
 *     <HeaderMenu label="More options" actions={actions} />
 * </Header>
 */
export function Header({ children }: HeaderProps) {
    return <header className="backstage-header">
        <HeaderLogo />
        {children && <div className="backstage-header-actions">{children}</div>}
    </header>;
}
