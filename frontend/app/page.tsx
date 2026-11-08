"use client";

import Link from "next/link";
import { ListFilterIcon, Search01Icon } from "@hugeicons/core-free-icons";
import { Avatar } from "../components/avatar/avatar";
import { Icon } from "../components/icon/icon";
import type { PostProps } from "../components/post/post";
import { PostWithMenu } from "../components/post/postWithMenu";
import { Typography } from "../components/typography/typography";
import { useProfile } from "../hooks/useProfile";
import type { UserRes } from "../lib/api/types";
import "./page.css";

// ---- User avatar ----

/**
 * Props of `UserProfileAvatar`.
 */
export interface UserProfileAvatarProps {

    /**
     * Profile of the logged in user, `null` when logged out, or `undefined` while loading.
     */
    profile: UserRes | null | undefined;
}

/**
 * Avatar placed on top of the home page, which is a link to the user's profile,
 * or to the login page when not logged in.
 */
function UserProfileAvatar({ profile }: UserProfileAvatarProps) {

    // While loading it isn't a link yet, so nobody lands on login by mistake
    if (profile === undefined) return <Avatar user={undefined} />;

    // Not logged in
    if (profile === null) return <Link href="/login" aria-label="Log in">
        <Avatar user={null} />
    </Link>;

    // Logged in
    return <Link href={`/u/${profile.username}`} aria-label="Go to profile">
        <Avatar user={profile} />
    </Link>;
}

// ---- Mock data to try the UI ----

const MOCK_POSTS: Omit<PostProps, "menuItems">[] = Array.from({ length: 20 }, (_, i) => ({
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
                    <PostWithMenu
                        key={post.postId}
                        post={post}
                        owner="kanyewest"
                        viewer={profile ? "user" : "guest"}
                        linkToArtist
                    />
                ))}
            </section>
        </main>
    </div>;
}
