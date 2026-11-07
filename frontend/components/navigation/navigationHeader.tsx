'use client';

import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { IconShape } from "../icon";
import { HeaderButton } from "../layout/header/headerButton";
import { Typography } from "../typography";
import "./navigationHeader.css";

/**
 * Props of `NavigationHeader`.
 */
export interface NavigationHeaderProps {

    /** Title of the open page, and of the one leaving during a transition. */
    titles: { key: string; title: string; leaving: boolean }[];

    /** Where the back arrow leads, on the root page. When set, `onBack` isn't used. */
    exitHref?: string;

    /** Icon of the button while `exitHref` is set, e.g. `Cancel01Icon`. Defaults to the back arrow. */
    exitIcon?: IconShape;

    /** Called by the back arrow on any other page. */
    onBack: () => void;
}

/**
 * Header of a `NavigationView`: a back arrow and the open page's centered title. The titles
 * move along with the pages, following the view's `data-direction`.
 */
export function NavigationHeader({ titles, exitHref, exitIcon = ArrowLeft01Icon, onBack }: NavigationHeaderProps) {

    return <header className="backstage-navigation-header">
        <HeaderButton
            icon={exitHref ? exitIcon : ArrowLeft01Icon}
            label={exitHref && exitIcon !== ArrowLeft01Icon ? "Close" : "Back"}
            href={exitHref}
            onClick={exitHref ? undefined : onBack}
        />

        <div className="backstage-navigation-header-titles">
            {titles.map(({ key, title, leaving }) => <div
                key={`title:${key}`}
                className="backstage-navigation-header-title"
                data-leaving={leaving || undefined}
                aria-hidden={leaving || undefined}
            >
                <Typography as="h1" bold align="center">{title}</Typography>
            </div>)}
        </div>
    </header>;
}
