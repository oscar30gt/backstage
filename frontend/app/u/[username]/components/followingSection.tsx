'use client';

import Link from "next/link";
import { Avatar } from "../../../../components/avatar";
import { useFollowing } from "../../../../hooks/useFollowing";
import { Profiles, UserProfile } from "../../../../lib/users";

interface FollowingSectionProps {
    isOwn: boolean | undefined;
}

export function FollowingSection({ isOwn }: FollowingSectionProps) {
    const { artists, loading, loadingMore, error, nextCursor, loadMore } = useFollowing(isOwn === true);

    if (isOwn === undefined) return null;

    return <section className="following" aria-labelledby="following-heading">
        <Typography variant="title" id="following-heading">Following</Typography>
        {!isOwn ? <Typography variant="caption" className="section-status">Following is private.</Typography>
            : loading ? <Typography variant="caption" className="section-status">Loading...</Typography>
            : error && artists.length === 0 ? <Typography variant="caption" className="section-status">Couldn't load following.</Typography>
                : artists.length === 0 ? <Typography variant="caption" className="section-status">Not following any artists yet.</Typography>
                    : <div
                        className="following-list"
                        onScroll={event => {
                            const element = event.currentTarget;
                            if (element.scrollLeft + element.clientWidth >= element.scrollWidth - 80) loadMore();
                        }}
                    >
                        {artists.map(artist => {
                            const profile = profiles[artist.username] ?? {
                                username: artist.username,
                                name: artist.username,
                                avatarUrl: null,
                            };
                            return <Link
                                className="following-artist"
                                href={`/u/${artist.username}`}
                                key={artist.username}
                                aria-label={`View ${profile.name}'s profile`}
                            >
                                <Avatar user={profile} size="large" />
                                <span>{profile.name}</span>
                            </Link>;
                        })}
                        {loadingMore && <span className="section-status">Loading...</span>}
                        {!nextCursor && <span className="sr-only">End of following list</span>}
                    </div>}
    </section>;
}
