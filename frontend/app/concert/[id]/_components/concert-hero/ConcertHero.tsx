"use client";

import "./concertHero.css";

import { Flag01Icon, UnavailableIcon, UserIcon } from "@hugeicons/core-free-icons";
import { useRouter } from "next/navigation";

import { Header, HeaderLogo, HeaderMenu, HeaderSpacer } from "@/components/layout";
import { Menu } from "@/components/menu";
import { Typography } from "@/components/typography";
import { useBlock } from "@/hooks/useBlock";
import { useLoggedUsername } from "@/contexts/session-context";
import { useReport } from "@/hooks/useReport";
import { API } from "@/lib/api/endpoints";

import { type Concert } from "../../_hooks/useConcert";

/** Reasons offered when reporting a concert, sent as the report's reason. */
const REPORT_REASONS = [
    "Wrong Date or Venue",
    "Cancelled or Fake Event",
    "Spam or Scam",
    "Other",
];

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
 * Top of a concert: its picture fading into the page, the header over it (with a menu to go to
 * the artist, block it when logged in, see `useBlock`, or report the concert, see `useReport`), and the title.
 *
 * @example
 * <ConcertHero concert={concert} />
 */
export function ConcertHero({ concert }: ConcertHeroProps) {

    const router = useRouter();
    const me = useLoggedUsername();
    const blocking = useBlock(concert.artistUsername);
    const report = useReport({ noun: "concert", send: (reason) => API.reportDate(concert.id, { reason }), reasons: REPORT_REASONS });

    return (
        <>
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
                        {me && me !== concert.artistUsername && <Menu.Item icon={UnavailableIcon} onSelect={blocking.block}>
                            {`Block @${concert.artistUsername}`}
                        </Menu.Item>}
                        <Menu.Item icon={Flag01Icon} onSelect={report.open}>Report Concert</Menu.Item>
                    </HeaderMenu>
                </Header>

                <div className="concert-hero-titles">
                    <Typography align="center" className="concert-hero-subtitle">{concert.subtitle}</Typography>
                    <Typography variant="headline" align="center" className="concert-hero-title">{concert.title}</Typography>
                </div>
            </div>

            {blocking.dialog}
            {report.dialog}
        </>
    );
}
