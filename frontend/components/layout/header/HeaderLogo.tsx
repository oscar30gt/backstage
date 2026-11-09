import "./headerLogo.css";

import Image from "next/image";
import Link from "next/link";

import logoSmall from "../../../assets/logo/logo-small.png";

/**
 * Backstage logo for the `Header`, linking to the home page.
 *
 * For now it's always the small logo. It's meant to switch to the full one
 * (`assets/logo/logo.png`) on larger displays.
 *
 * @example
 * <HeaderLogo />
 */
export function HeaderLogo() {

    return (
        <Link href="/" className="backstage-header-logo">
            <Image src={logoSmall} height={48} alt="Backstage" />
        </Link>
    );
}
