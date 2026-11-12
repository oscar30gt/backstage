"use client";

import "./followersSheet.css";

import Link from "next/link";

import { Avatar } from "@/components/avatar";
import { Sheet } from "@/components/sheet";
import { Skeleton } from "@/components/skeleton";
import { Typography } from "@/components/typography";
import { useNearEnd } from "@/hooks/useNearEnd";

import { useFollowers } from "../../_hooks/useFollowers";

/** Followers that stand in for the list while it loads. */
const SKELETONS = 6;

/**
 * Placeholder of a follower while the list loads: their avatar, name and username.
 */
function FollowerSkeleton() {

    return (
        <div className="follower">
            <Skeleton radius="full" className="backstage-avatar" />
            <div className="follower-names">
                <Skeleton text="label" width="8rem" />
                <Skeleton text="caption" width="5rem" />
            </div>
        </div>
    );
}

/**
 * Props for the `FollowersSheet` component.
 */
export interface FollowersSheetProps {

    /**
     * The artist, who is the only one that can see them.
     */
    username: string;

    /**
     * Called once it's closed. Stop rendering it in it.
     */
    onClose: () => void;
}

/**
 * Sheet with who follows an artist, for the artist itself: each one leads to their profile.
 * More load as it's scrolled to the end.
 *
 * @example
 * {showingFollowers && <FollowersSheet username={profile.username} onClose={() => setShowingFollowers(false)} />}
 */
export function FollowersSheet({ username, onClose }: FollowersSheetProps) {

    const { followers, loading, nextCursor, error, loadMore } = useFollowers(username);
    const end = useNearEnd(loadMore, !!nextCursor && !error, [loadMore, followers.length]);

    /** The list, or what's shown instead. */
    function content() {
        if (loading) return <div className="followers-list" aria-busy="true" aria-label="Loading followers">
            {Array.from({ length: SKELETONS }, (_, i) => <FollowerSkeleton key={i} />)}
        </div>;
        if (error && followers.length === 0) return <Typography variant="caption" align="center" className="followers-status">Couldn't load the followers.</Typography>;
        if (followers.length === 0) return <Typography variant="caption" align="center" className="followers-status">No followers yet.</Typography>;

        return (
            <div className="followers-list">
                {followers.map((follower) => <Link
                    className="follower"
                    href={`/u/${follower.username}`}
                    key={follower.username}
                    aria-label={`View ${follower.name}'s profile`}
                >
                    <Avatar user={follower} />
                    <div className="follower-names">
                        <Typography variant="label">{follower.name}</Typography>
                        <Typography variant="caption">{`@${follower.username}`}</Typography>
                    </div>
                </Link>)}
                {nextCursor && !error && <>
                    <div ref={end} aria-hidden="true" />
                    <FollowerSkeleton />
                </>}
                {error && <Typography variant="caption" align="center" className="followers-status">Couldn't load more followers.</Typography>}
            </div>
        );
    }

    return (
        <Sheet title="Followers" resizable onClose={onClose}>
            {content()}
        </Sheet>
    );
}
