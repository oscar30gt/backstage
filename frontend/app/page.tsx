"use client";

import { useState } from "react";
import Link from "next/link";
import { ListFilterIcon, Search01Icon } from "@hugeicons/core-free-icons";
import { Avatar } from "../components/avatar";
import { Icon } from "../components/icon";
import { Header } from "../components/layout/header/header";
import { HeaderSpacer } from "../components/layout/header/headerSpacer";
import { TicketPost, TicketPostProps } from "../components/post/ticketPost";
import { TourPreviewModal, TourConcertDate } from "../components/post/tourPreviewModal";
import { Typography } from "../components/typography";
import { useProfile } from "../hooks/useProfile";
import type { UserRes } from "../lib/api/types";
import "./page.css";

/**
 * Avatar placed on top of the home page, which is a link to the user's profile,
 * or to the login page when not logged in.
 */
function UserProfileAvatar({ profile }: { profile: UserRes | null | undefined; }) {
    // While loading it isn't a link yet, so nobody lands on login by mistake
    if (profile === undefined) return <Avatar user={undefined} />;

    // Not logged in
    if (profile === null) return (
        <Link href="/login" aria-label="Log in">
            <Avatar user={null} />
        </Link>
    );

    // Logged in
    return (
        <Link href={`/u/${profile.username}`} aria-label="Go to profile">
            <Avatar user={profile} />
        </Link>
    );
}

/**
 * Search field and filters button, which stay on top while scrolling the feed.
 * They don't do anything yet.
 */
function FeedSearch() {
    return <div className="feed-search" role="search">
        <label className="search-field backstage-glass">
            <Icon icon={Search01Icon} />
            <input type="search" enterKeyHint="search" placeholder="Shows in Spain, Pop..." aria-label="Search shows" />
        </label>
        <button type="button" className="filter-button backstage-glass" aria-label="Filters" title="Filters">
            <Icon icon={ListFilterIcon} />
        </button>
    </div>;
}

// ---- Mock data to try the UI ----

const MOCK_POSTS: TicketPostProps[] = [
    {
        id: 1,
        title: "$ome $pecial $hows\nfor EU",
        owner: "drake",
        artistName: "Drake",
        themeColor: "#e2e2e2",
        datesCount: 24,
        commentsCount: "2.4K",
        likesCount: "4M",
        sharesCount: "267K",
        initialLiked: true,
    },
    {
        id: 2,
        title: "Motomami\nWorld Tour",
        owner: "rosalia",
        artistName: "Rosalía",
        themeColor: "#ef233c",
        datesCount: 1,
        singleDateLabel: "Palau Sant Jordi",
        commentsCount: "12K",
        likesCount: "1.2M",
        sharesCount: "50K",
        initialLiked: false,
    }
];

const MOCK_DATES: TourConcertDate[] = Array.from({ length: 12 }, (_, i) => ({
    id: i + 1,
    dateLabel: "June 01",
    venueName: "SoFi Stadium",
    ticketsUrl: "https://ticketmaster.com",
}));

// ---- Page ----

export default function Page() {

    const [profile] = useProfile();

    return <main id="feed-page">

        <header>
            <div className="top">
                <Typography variant="headline" bold>For You</Typography>
                <UserProfileAvatar profile={profile} />
            </div>
            <div className="bottom">
                <label className="search-field">
                    <input type="search" enterKeyHint="search" placeholder="Shows in Spain, Pop..." aria-label="Search shows" />
                    <Icon icon={Search01Icon} />
                </label>
                <button type="button" className="filter-button" aria-label="Filters" title="Filters">
                    <Icon icon={ListFilterIcon} />
                </button>
            </div>
        </header>

        <section id="posts">
            {MOCK_POSTS.map((post) => (
                <TicketPost
                    key={post.id}
                    {...post}
                />
            ))}
        </section>
    </main>;
}
