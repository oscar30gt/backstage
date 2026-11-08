"use client";

import { useParams } from "next/navigation";
import { Add01Icon, Settings02Icon } from "@hugeicons/core-free-icons";
import { IconButton } from "../../../components/buttons/iconButton";
import { FormError } from "../../../components/forms/formError";
import { Header } from "../../../components/layout/header/header";
import { HeaderLogo } from "../../../components/layout/header/headerLogo";
import { HeaderSpacer } from "../../../components/layout/header/headerSpacer";
import { PageStatus } from "../../../components/layout/pageStatus";
import { TabView } from "../../../components/tabView/tabView";
import { Typography } from "../../../components/typography/typography";
import { useProfile } from "../../../hooks/useProfile";
import type { ArtistRes, UserRes } from "../../../lib/api/types";
import { AboutArtist } from "./_components/aboutArtist";
import { ArtistPosts } from "./_components/artistPosts";
import { CloseToYou } from "./_components/closeToYou";
import { FollowButton } from "./_components/followButton";
import { FollowingSection } from "./_components/followingSection";
import { LikedPostsSection } from "./_components/likedPostsSection";
import { NextDates } from "./_components/nextDates";
import { ProfileIdentity } from "./_components/profileIdentity";
import { ProfileMenu } from "./_components/profileMenu";
import { ProfileSkeleton } from "./_components/profileSkeleton";
import { useArtistPosts } from "./_hooks/useArtistPosts";
import { useArtistProfile } from "./_hooks/useArtistProfile";
import { useFollowArtist } from "./_hooks/useFollowArtist";
import { useScrollTint } from "./_hooks/useScrollTint";
import { useUpcomingDates } from "./_hooks/useUpcomingDates";
import "./page.css";

// ---- Regular users ----

/**
 * Props of `OwnUserProfile`.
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

    return <div id="profile-page">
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
    </div>;
}

/**
 * Props of `UserProfile`.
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

    return <div id="profile-page">
        <Header>
            <HeaderLogo />
            <HeaderSpacer />
            <ProfileMenu profile={profile} loggedIn={loggedIn} />
        </Header>

        <main>
            <ProfileIdentity user={profile} />
            <FollowingSection isOwn={false} username={profile.username} />
            <LikedPostsSection isOwn={false} username={profile.username} loggedIn={loggedIn} />
        </main>
    </div>;
}

// ---- Artists ----

/**
 * Props of `OwnArtistProfile`.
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
 * Your own artist profile: your activity and your announcements, in tabs.
 */
function OwnArtistProfile({ profile, artist }: OwnArtistProfileProps) {

    const posts = useArtistPosts(profile.username);

    return <div id="profile-page">
        <Header>
            <HeaderLogo />
            <HeaderSpacer />
            <IconButton icon={Add01Icon} label="New post" href={`/u/${profile.username}/new`} />
            <IconButton icon={Settings02Icon} label="Settings" href={`/u/${profile.username}/settings`} />
        </Header>

        <main>
            <ProfileIdentity user={profile} followers={artist.followers} />
            <TabView label="Profile sections" className="profile-tabs" defaultSelected={1} tabs={[
                {
                    label: "Activity",
                    content: <>
                        <FollowingSection isOwn username={profile.username} />
                        <LikedPostsSection isOwn username={profile.username} loggedIn />
                    </>,
                },
                {
                    label: "My announcements",
                    content: <ArtistPosts posts={posts} artistName={profile.name} viewer="owner" />,
                },
            ]} />
        </main>
    </div>;
}

/**
 * Props of `ArtistProfile`.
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
    const { dates, venues } = useUpcomingDates(posts);
    useScrollTint(profile.avatarUrl);

    return <div id="profile-page">
        <Header>
            <HeaderLogo />
            <HeaderSpacer />
            <FollowButton follow={follow} />
            <ProfileMenu profile={profile} loggedIn={loggedIn} />
        </Header>

        <main>
            <ProfileIdentity user={profile} followers={follow.followers} />
            <FormError message={follow.error} className="artist-follow-error" />
            <CloseToYou dates={dates} venues={venues} city={artist.city} />
            <NextDates dates={dates} venues={venues} city={artist.city} />
            <AboutArtist name={profile.name} biography={artist.biography} />
            <section className="artist-section" aria-labelledby="latest-posts-heading">
                <Typography variant="title" id="latest-posts-heading">Latest Posts</Typography>
                <ArtistPosts posts={posts} artistName={profile.name} viewer={loggedIn ? "user" : "guest"} />
            </section>
        </main>
    </div>;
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
    const [profile] = useProfile(username);
    const [me] = useProfile();
    const artist = useArtistProfile(username);

    // Everything is waited for, so the page doesn't change from one profile to another
    if (profile === undefined || me === undefined || (profile && artist === undefined)) return <div id="profile-page">
        <ProfileSkeleton />
    </div>;

    if (profile === null) return <div id="profile-page">
        <PageStatus message="User not found" />
    </div>;

    const isOwn = me?.username === profile.username;
    const loggedIn = me !== null;

    if (artist) return isOwn
        ? <OwnArtistProfile profile={profile} artist={artist} />
        : <ArtistProfile profile={profile} artist={artist} loggedIn={loggedIn} />;

    return isOwn
        ? <OwnUserProfile profile={profile} />
        : <UserProfile profile={profile} loggedIn={loggedIn} />;
}
