"use client";

import "./concertHero.css";

import { Flag01Icon, UserIcon } from "@hugeicons/core-free-icons";
import { useRouter } from "next/navigation";

import { Header, HeaderLogo, HeaderMenu, HeaderSpacer } from "@/components/layout";
import { Menu } from "@/components/menu";
import { Typography } from "@/components/typography";

import { type Concert } from "../../_hooks/useConcert";

/**
 * Props for the `ConcertHero` component.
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

    return (
        <div className="concert-hero">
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
                <Typography align="center" className="concert-hero-subtitle">{concert.subtitle}</Typography>
                <Typography variant="headline" align="center" className="concert-hero-title">{concert.title}</Typography>
            </div>
        </div>
    );
}
