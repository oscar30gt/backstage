"use client";

import { useState } from "react";
import Link from "next/link";
import { ListFilterIcon, Search01Icon } from "@hugeicons/core-free-icons";
import { Avatar } from "../components/avatar";
import { Icon } from "../components/icon";
import { Header } from "../components/layout/header/header";
import { HeaderSpacer } from "../components/layout/header/headerSpacer";
import { Typography } from "../components/typography";
import { useProfile } from "../hooks/useProfile";
import type { UserRes } from "../lib/api/types";
import "./page.css";
import { Post, PostProps } from "../components/post/post";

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

const MOCK_POSTS: PostProps[] = Array.from({ length: 20 }, (_, i) => ({
    postId: i,
    imageUrl: "https://i.redd.it/9oqn0t5lbpe41.jpg",
    theme: "#a85d2a",
    title: "Saint Pablo Tour",
    author: "Kanye West",
    datesCount: 16,
    commentsEnabled: true,
    commentsCount: 100,
    liked: false,
    likesCount: 4012,
    sharesCount: 222,
}));


// ---- Page ----

export default function Page() {

    const [profile] = useProfile();

    return <div id="feed-page">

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

        <main>
            <section id="posts">
                {MOCK_POSTS.map((post) => (
                    <Post
                        key={post.postId}
                        {...post}
                    />
                ))}
            </section>
        </main>
    </div>;
}
