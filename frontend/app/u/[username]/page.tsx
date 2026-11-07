'use client';

import { useParams } from "next/navigation";
import { Add01Icon, Settings02Icon } from "@hugeicons/core-free-icons";
import { FormError } from "../../../components/forms/formError";
import { Header } from "../../../components/layout/header/header";
import { HeaderButton } from "../../../components/layout/header/headerButton";
import { HeaderLogo } from "../../../components/layout/header/headerLogo";
import { HeaderSpacer } from "../../../components/layout/header/headerSpacer";
import { TabView } from "../../../components/tabView";
import { Typography } from "../../../components/typography";
import { useProfile } from "../../../hooks/useProfile";
import type { ArtistRes, UserRes } from "../../../lib/api/types";
import { AboutArtist } from "./components/aboutArtist";
import { ArtistPosts } from "./components/artistPosts";
import { FollowButton } from "./components/followButton";
import { FollowingSection } from "./components/followingSection";
import { LikedPostsSection } from "./components/likedPostsSection";
import { CloseToYou, NextDates } from "./components/nextDates";
import { ProfileIdentity } from "./components/profileIdentity";
import { ProfileMenu } from "./components/profileMenu";
import { useArtistPosts } from "./hooks/useArtistPosts";
import { useArtistProfile } from "./hooks/useArtistProfile";
import { useFollowArtist } from "./hooks/useFollowArtist";
import { useScrollTint } from "./hooks/useScrollTint";
import { useUpcomingDates } from "./hooks/useUpcomingDates";
import "./page.css";

/**
 * Profile of a user, `/u/:username`. There are four of them, depending on whether the user
 * is an artist and whether it's the logged in user's own profile.
 *
 * Mobile first.
 */
export default function ProfilePage() {
    const { username } = useParams<{ username: string }>();
    // undefined while loading, null when there's no such user (or no session, for `me`)
    const [profile] = useProfile(username);
    const [me] = useProfile();
    const artist = useArtistProfile(username);

    // Everything is waited for, so the page doesn't change from one profile to another
    if (profile === undefined || me === undefined || (profile && artist === undefined)) return <div id="user-profile">
        <Header><HeaderLogo /></Header>
        <main>
            <Typography className="status">Loading...</Typography>
        </main>
    </div>;

    if (profile === null) return <div id="user-profile">
        <Header><HeaderLogo /></Header>
        <main>
            <Typography className="status">User not found</Typography>
        </main>
    </div>;

    const isOwn = me?.username === profile.username;
    if (artist) return isOwn
        ? <OwnArtistProfile profile={profile} artist={artist} />
        : <ArtistProfile profile={profile} artist={artist} loggedIn={me !== null} />;
    return isOwn
        ? <OwnUserProfile profile={profile} />
        : <UserProfile profile={profile} loggedIn={me !== null} />;
}


// ---- Regular users ----

/** Your own profile: what you follow and like, and the way to the settings. */
function OwnUserProfile({ profile }: { profile: UserRes }) {
    return <div id="user-profile">
        <Header>
            <HeaderLogo />
            <HeaderSpacer />
            <HeaderButton icon={Settings02Icon} label="Settings" href={`/u/${profile.username}/settings`} />
        </Header>
        <main>
            <ProfileIdentity user={profile} />
            <FollowingSection isOwn username={profile.username} />
            <LikedPostsSection isOwn username={profile.username} />
        </main>
    </div>;
}

/** Someone else's profile: what they follow and like, if they show it. */
function UserProfile({ profile, loggedIn }: { profile: UserRes; loggedIn: boolean }) {
    return <div id="user-profile">
        <Header>
            <HeaderLogo />
            <HeaderSpacer />
            <ProfileMenu profile={profile} loggedIn={loggedIn} />
        </Header>
        <main>
            <ProfileIdentity user={profile} />
            <FollowingSection isOwn={false} username={profile.username} />
            <LikedPostsSection isOwn={false} username={profile.username} />
        </main>
    </div>;
}


// ---- Artists ----

/** Your own artist profile: your activity and your announcements, in tabs. */
function OwnArtistProfile({ profile, artist }: { profile: UserRes; artist: ArtistRes }) {
    const posts = useArtistPosts(profile.username);

    return <div id="user-profile">
        <Header>
            <HeaderLogo />
            <HeaderSpacer />
            <HeaderButton icon={Add01Icon} label="New post" href={`/u/${profile.username}/new`} />
            <HeaderButton icon={Settings02Icon} label="Settings" href={`/u/${profile.username}/settings`} />
        </Header>
        <main>
            <ProfileIdentity user={profile} followers={artist.followers} />
            <TabView label="Profile sections" className="profile-tabs" defaultSelected={1} tabs={[
                {
                    label: "Activity",
                    content: <>
                        <FollowingSection isOwn username={profile.username} />
                        <LikedPostsSection isOwn username={profile.username} />
                    </>,
                },
                {
                    label: "My announcements",
                    content: <ArtistPosts posts={posts} artistName={profile.name} />,
                },
            ]} />
        </main>
    </div>;
}

/** An artist's public profile, tinted with the color of their picture. */
function ArtistProfile({ profile, artist, loggedIn }: { profile: UserRes; artist: ArtistRes; loggedIn: boolean }) {
    const follow = useFollowArtist(profile.username, loggedIn, artist.followers);
    const posts = useArtistPosts(profile.username);
    const { dates, venues } = useUpcomingDates(posts);
    useScrollTint(profile.avatarUrl);

    return <div id="user-profile">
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
                <ArtistPosts posts={posts} artistName={profile.name} />
            </section>
        </main>
    </div>;
}
