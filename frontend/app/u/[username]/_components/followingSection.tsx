"use client";

import Link from "next/link";
import { Avatar } from "../../../../components/avatar/avatar";
import { Typography } from "../../../../components/typography/typography";
import { useFollowing } from "../_hooks/useFollowing";
import "./followingSection.css";

/** Distance from the end of the list, in pixels, at which the next page loads. */
const LOAD_MORE_DISTANCE = 80;

/**
 * Props of `FollowingSection`.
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
        if (loading) return <Typography variant="caption" className="section-status">Loading...</Typography>;
        if (error && artists.length === 0) return <Typography variant="caption" className="section-status">Couldn't load following.</Typography>;
        if (artists.length === 0) return <Typography variant="caption" className="section-status">Not following any artists yet.</Typography>;

        return <div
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
            {loadingMore && <Typography variant="caption" className="section-status">Loading...</Typography>}
            {!nextCursor && <Typography variant="label" className="backstage-sr-only">End of following list</Typography>}
        </div>;
    }

    return <section className="following-section" aria-labelledby="following-heading">
        <Typography variant="title" id="following-heading">Following</Typography>
        {content()}
    </section>;
}
