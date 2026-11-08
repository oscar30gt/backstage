import { FormError } from "../forms/formError";
import { Typography } from "../typography/typography";
import { Header } from "./header/header";
import { HeaderLogo } from "./header/headerLogo";
import "./pageStatus.css";

/**
 * Props of `PageStatus`.
 */
export interface PageStatusProps {

    /**
     * What's going on, e.g. `"User not found"`. Hidden while there's an `error`.
     */
    message: string;

    /**
     * Why the page can't be shown. Shown instead of `message` when it isn't empty.
     */
    error?: string;
}

/**
 * Whole page content when a page can't show its own: the `Header` with the logo, and a centered
 * message under it. It goes inside the page's root element, in place of its content. Not for
 * loading: pages show a skeleton of themselves meanwhile (see `Skeleton`).
 *
 * @example
 * if (profile === null) return <div id="profile-page">
 *     <PageStatus message="User not found" />
 * </div>;
 */
export function PageStatus({ message, error = "" }: PageStatusProps) {

    return <>
        <Header><HeaderLogo /></Header>
        <main className="backstage-page-status">
            {error
                ? <FormError message={error} />
                : <Typography align="center">{message}</Typography>}
        </main>
    </>;
}
