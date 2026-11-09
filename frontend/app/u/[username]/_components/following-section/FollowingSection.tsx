"use client";

import "./followingSection.css";

import Link from "next/link";

import { Avatar } from "@/components/avatar";
import { Skeleton } from "@/components/skeleton";
import { Typography } from "@/components/typography";

import { useFollowing } from "../../_hooks/useFollowing";

/** Distance from the end of the list, in pixels, at which the next page loads. */
const LOAD_MORE_DISTANCE = 80;

/** Artists that stand in for the list while it loads, enough to fill a row. */
export const FOLLOWING_SKELETONS = 4;

/**
 * Placeholder of an artist of the list while it loads: their avatar and name.
 */
export function FollowingArtistSkeleton() {

    return (
        <div className="following-artist">
            <Skeleton radius="full" className="backstage-avatar" />
            <Skeleton text="label" width="4.5rem" />
        </div>
    );
}

/**
 * Props for the `FollowingSection` component.
 */
export interface FollowingSectionProps {

    /**
     * Whether it's the logged in user's own profile. Nothing is shown while it's `undefined`.
     */
    isOwn: boolean | undefined;

    /**
     * User whose follows are shown.
     */
    username: string;
}

/**
 * Artists a user follows, as a row of avatars that loads more as it's scrolled sideways.
 *
 * @example
 * <FollowingSection isOwn username={profile.username} />
 */
export function FollowingSection({ isOwn, username }: FollowingSectionProps) {

    const { artists, loading, loadingMore, error, nextCursor, loadMore } = useFollowing(username, isOwn);

    if (isOwn === undefined) return null;

    /** What's shown under the title. */
    function content() {
        if (loading) return <div className="following-list" aria-busy="true" aria-label="Loading following">
            {Array.from({ length: FOLLOWING_SKELETONS }, (_, i) => <FollowingArtistSkeleton key={i} />)}
        </div>;
        if (error && artists.length === 0) return <Typography variant="caption" className="section-status">Couldn't load following.</Typography>;
        if (artists.length === 0) return <Typography variant="caption" className="section-status">Not following any artists yet.</Typography>;

        return (
            <div
                className="following-list"
                onScroll={(event) => {
                    const element = event.currentTarget;
                    if (element.scrollLeft + element.clientWidth >= element.scrollWidth - LOAD_MORE_DISTANCE) loadMore();
                }}
            >
                {artists.map((artist) => <Link
                    className="following-artist"
                    href={`/u/${artist.username}`}
                    key={artist.username}
                    aria-label={`View ${artist.name}'s profile`}
                >
                    <Avatar user={artist} />
                    <Typography variant="label">{artist.name}</Typography>
                </Link>)}
                {loadingMore && <FollowingArtistSkeleton />}
                {!nextCursor && <Typography variant="label" className="backstage-sr-only">End of following list</Typography>}
            </div>
        );
    }

    return (
        <section className="following-section" aria-labelledby="following-heading">
            <Typography variant="title" id="following-heading">Following</Typography>
            {content()}
        </section>
    );
}
