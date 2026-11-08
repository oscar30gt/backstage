"use client";

import { useRouter } from "next/navigation";
import { Flag01Icon, UserIcon } from "@hugeicons/core-free-icons";
import { Header } from "../../../../components/layout/header/header";
import { HeaderLogo } from "../../../../components/layout/header/headerLogo";
import { HeaderMenu } from "../../../../components/layout/header/headerMenu";
import { HeaderSpacer } from "../../../../components/layout/header/headerSpacer";
import { Menu } from "../../../../components/menu/menu";
import type { Concert } from "../_hooks/useConcert";
import "./concertHero.css";

/**
 * Props of `ConcertHero`.
 */
export interface ConcertHeroProps {

    /**
     * The concert shown.
     */
    concert: Concert;
}

/**
 * Top of a concert: its picture fading into the page, the header over it, and the title.
 *
 * @example
 * <ConcertHero concert={concert} />
 */
export function ConcertHero({ concert }: ConcertHeroProps) {

    const router = useRouter();

    return <div className="concert-hero">
        {concert.bannerUrl
            ? <img src={concert.bannerUrl} alt={concert.title} className="concert-hero-image" />
            : <div className="concert-hero-placeholder" />}
        <div className="concert-hero-gradient" />

        <Header className="concert-hero-header">
            <HeaderLogo />
            <HeaderSpacer />
            <HeaderMenu label="More options">
                <Menu.Item icon={UserIcon} onSelect={() => router.push(`/u/${concert.artistUsername}`)}>{`View ${concert.artistName}'s Profile`}</Menu.Item>
                <Menu.Item icon={Flag01Icon} onSelect={() => alert("Concert reported.")}>Report Concert</Menu.Item>
            </HeaderMenu>
        </Header>

        <div className="concert-hero-titles">
            <p className="concert-hero-subtitle">{concert.subtitle}</p>
            <h1 className="concert-hero-title">{concert.title}</h1>
        </div>
    </div>;
}
