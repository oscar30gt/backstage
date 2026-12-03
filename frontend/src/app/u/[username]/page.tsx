"use client";

import "./page.css";

import { Add01Icon, Location01Icon, Settings02Icon } from "@hugeicons/core-free-icons";
import { notFound, useParams } from "next/navigation";
import { useState } from "react";

import { IconButton } from "@/components/buttons";
import { ExtensibleText } from "@/components/extensible-text";
import { FormError } from "@/components/forms";
import { Icon } from "@/components/icon";
import { Header, HeaderLogo, HeaderSpacer } from "@/components/layout";
import { TabView } from "@/components/tab-view";
import { Typography } from "@/components/typography";
import { useLoggedUsername } from "@/contexts/session-context";
import { useProfile } from "@/contexts/user-cache-context";
import { type ArtistRes, type UserRes } from "@/lib/api/types";
import { Format } from "@/lib/format";

import { ArtistPosts } from "./_components/artist-posts/ArtistPosts";
import { FollowButton } from "./_components/FollowButton";
import { FollowersSheet } from "./_components/followers-sheet/FollowersSheet";
import { FollowingSection } from "./_components/following-section/FollowingSection";
import { LikedPostsSection } from "./_components/liked-posts-section/LikedPostsSection";
import { NextDates } from "./_components/next-dates/NextDates";
import { ProfileIdentity } from "./_components/profile-identity/ProfileIdentity";
import { ProfileMenu } from "./_components/ProfileMenu";
import { ProfileSkeleton } from "./_components/ProfileSkeleton";
import { useArtistPosts } from "./_hooks/useArtistPosts";
import { useArtistProfile } from "./_hooks/useArtistProfile";
import { useFollowArtist } from "./_hooks/useFollowArtist";
import { useScrollTint } from "./_hooks/useScrollTint";
import { useUpcomingDates } from "./_hooks/useUpcomingDates";

// ---- Regular users ----

/**
 * Props for the `OwnUserProfile` component.
 */
export interface OwnUserProfileProps {

    /**
     * The logged in user.
     */
    profile: UserRes;
}

/**
 * Your own profile: what you follow and like, and the way to the settings.
 */
function OwnUserProfile({ profile }: OwnUserProfileProps) {

    return (
        <div id="profile-page">
            <Header>
                <HeaderLogo />
                <HeaderSpacer />
                <IconButton icon={Settings02Icon} label="Settings" href={`/u/${profile.username}/settings`} />
            </Header>

            <main>
                <ProfileIdentity user={profile} />
                <FollowingSection isOwn username={profile.username} />
                <LikedPostsSection isOwn username={profile.username} loggedIn />
            </main>
        </div>
    );
}

/**
 * Props for the `UserProfile` component.
 */
export interface UserProfileProps {

    /**
     * Whose profile it is.
     */
    profile: UserRes;

    /**
     * Whether someone is logged in, so they can report the user and the posts they like.
     */
    loggedIn: boolean;
}

/**
 * Someone else's profile: what they follow and like, if they show it.
 */
function UserProfile({ profile, loggedIn }: UserProfileProps) {

    return (
        <div id="profile-page">
            <Header>
                <HeaderLogo />
                <HeaderSpacer />
                <ProfileMenu profile={profile} />
            </Header>

            <main>
                <ProfileIdentity user={profile} />
                <FollowingSection isOwn={false} username={profile.username} />
                <LikedPostsSection isOwn={false} username={profile.username} loggedIn={loggedIn} />
            </main>
        </div>
    );
}

// ---- Artists ----

/**
 * Props for the `OwnArtistProfile` component.
 */
export interface OwnArtistProfileProps {

    /**
     * The logged in user.
     */
    profile: UserRes;

    /**
     * Their artist profile.
     */
    artist: ArtistRes;
}

/**
 * Your own artist profile: your activity and your announcements, in tabs. Only you can see who
 * follows you, from the followers count.
 */
function OwnArtistProfile({ profile, artist }: OwnArtistProfileProps) {

    const posts = useArtistPosts(profile.username);
    const [showingFollowers, setShowingFollowers] = useState(false);

    return (
        <div id="profile-page">
            <Header>
                <HeaderLogo />
                <HeaderSpacer />
                <IconButton icon={Add01Icon} label="New post" href={`/u/${profile.username}/new`} />
                <IconButton icon={Settings02Icon} label="Settings" href={`/u/${profile.username}/settings`} />
            </Header>

            <main>
                <ProfileIdentity user={profile} followers={artist.followers} onFollowersPress={() => setShowingFollowers(true)} />
                <TabView label="Profile sections" className="profile-tabs" tabs={[
                    {
                        label: "Activity",
                        content: <>
                            <FollowingSection isOwn username={profile.username} />
                            <LikedPostsSection isOwn username={profile.username} loggedIn />
                        </>,
                    },
                    {
                        label: "My announcements",
                        content: <ArtistPosts posts={posts} username={profile.username} viewer="owner" />,
                    },
                ]} />
            </main>

            {showingFollowers && <FollowersSheet onClose={() => setShowingFollowers(false)} />}
        </div>
    );
}

/**
 * Props for the `ArtistProfile` component.
 */
export interface ArtistProfileProps {

    /**
     * Whose profile it is.
     */
    profile: UserRes;

    /**
     * Their artist profile.
     */
    artist: ArtistRes;

    /**
     * Whether someone is logged in, so they can follow and report the artist and their posts.
     */
    loggedIn: boolean;
}

/**
 * An artist's public profile, tinted with the color of their picture.
 */
function ArtistProfile({ profile, artist, loggedIn }: ArtistProfileProps) {

    const follow = useFollowArtist(profile.username, loggedIn, artist.followers);
    const posts = useArtistPosts(profile.username);
    const { dates } = useUpcomingDates(posts);
    useScrollTint(profile.avatarUrl);

    return (
        <div id="profile-page">
            <Header>
                <HeaderLogo />
                <HeaderSpacer />
                <FollowButton follow={follow} />
                <ProfileMenu profile={profile} />
            </Header>

            <main>
                <ProfileIdentity user={profile} followers={follow.followers} />
                <FormError message={follow.error} className="artist-follow-error" />
                <NextDates dates={dates} />
                <section className="artist-section">
                    <Typography variant="title">{`About ${profile.name}`}</Typography>
                    {artist.city && <div className="artist-city">
                        <Icon icon={Location01Icon} size="s" />
                        <Typography variant="caption" as="span">{artist.city}</Typography>
                    </div>}
                    <ExtensibleText title={`About ${profile.name}`} text={Format.biography(artist.biography)} />
                </section>
                <section className="artist-section" aria-labelledby="latest-posts-heading">
                    <Typography variant="title" id="latest-posts-heading">Latest Posts</Typography>
                    <ArtistPosts posts={posts} username={profile.username} viewer={loggedIn ? "user" : "guest"} />
                </section>
            </main>
        </div>
    );
}

// ---- Page ----

/**
 * Profile of a user, `/u/:username`. There are four of them, depending on whether the user
 * is an artist and whether it's the logged in user's own profile.
 *
 * Mobile first.
 */
export default function Page() {

    const { username } = useParams<{ username: string }>();
    // undefined while loading, null when there's no such user (or no session, for `me`)
    const profile = useProfile(username);
    const me = useLoggedUsername();
    const artist = useArtistProfile(username);

    // Everything is waited for, so the page doesn't change from one profile to another
    if (profile === undefined || me === undefined || (profile && artist === undefined)) return <div id="profile-page">
        <ProfileSkeleton />
    </div>;

    if (profile === null) notFound();

    const isOwn = me === profile.username;
    const loggedIn = me !== null;

    if (artist) return isOwn
        ? <OwnArtistProfile profile={profile} artist={artist} />
        : <ArtistProfile profile={profile} artist={artist} loggedIn={loggedIn} />;

    return isOwn
        ? <OwnUserProfile profile={profile} />
        : <UserProfile profile={profile} loggedIn={loggedIn} />;
}
