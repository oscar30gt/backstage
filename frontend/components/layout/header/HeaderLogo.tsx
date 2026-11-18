import "./headerLogo.css";

import Image from "next/image";
import Link from "next/link";

import logo from "../../../assets/logo/logo.png";
import logoSmall from "../../../assets/logo/logo-small.png";

/**
 * Backstage logo for the `Header`, linking to the home page: the small one on mobile, the full
 * one on desktop. Both are rendered, the stylesheet shows one.
 *
 * @example
 * <HeaderLogo />
 */
export function HeaderLogo() {

    return (
        <Link href="/" className="backstage-header-logo" aria-label="Backstage">
            <Image src={logoSmall} height={48} alt="" className="header-logo-small" />
            <Image src={logo} height={48} alt="" className="header-logo-full" />
        </Link>
    );
}
