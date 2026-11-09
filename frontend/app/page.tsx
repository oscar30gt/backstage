"use client";

import "./page.css";

import { ListFilterIcon, Search01Icon } from "@hugeicons/core-free-icons";
import Link from "next/link";
import { useState } from "react";

import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { Post, postData, PostSkeletons } from "@/components/post";
import { Typography } from "@/components/typography";
import { useProfile } from "@/hooks/useProfile";
import { type UserRes } from "@/lib/api/types";

import { useFeedPosts } from "./_hooks/useFeedPosts";

// ---- User avatar ----

/**
 * Props for the `UserProfileAvatar` component.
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
    return (
        <Link href={`/u/${profile.username}`} aria-label="Go to profile">
            <Avatar user={profile} />
        </Link>
    );
}

// ---- Page ----

/** Posts that stand in for the feed while it loads, enough to fill the screen. */
const FEED_SKELETONS = 6;

export default function Page() {

    const [profile] = useProfile();
    const posts = useFeedPosts();
    // Posts deleted from here, hidden without loading the feed again
    const [deleted, setDeleted] = useState<number[]>([]);
    const shown = posts?.filter((post) => !deleted.includes(post.id));

    /** What's shown under the header. */
    function content() {
        if (shown === undefined) return <section id="posts" aria-busy="true" aria-label="Loading posts">
            <PostSkeletons count={FEED_SKELETONS} />
        </section>;
        if (shown === null) return <Typography variant="caption" align="center" className="feed-status">Couldn't load the posts.</Typography>;
        if (shown.length === 0) return <Typography variant="caption" align="center" className="feed-status">No posts yet.</Typography>;

        return (
            <section id="posts">
                {shown.map((post) => <Post
                    key={post.id}
                    post={postData(post, post.owner)}
                    menu={{
                        owner: post.owner,
                        viewer: profile?.username === post.owner ? "owner" : profile ? "user" : "guest",
                        linkToArtist: true,
                        onDeleted: () => setDeleted((ids) => [...ids, post.id]),
                    }}
                />)}
            </section>
        );
    }

    return (
        <div id="feed-page">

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
                {content()}
            </main>
        </div>
    );
}
