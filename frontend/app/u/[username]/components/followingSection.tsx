'use client';

import Link from "next/link";
import { Avatar } from "../../../../components/avatar";
import { Typography } from "../../../../components/typography";
import { useFollowing } from "../hooks/useFollowing";

interface FollowingSectionProps {
    isOwn: boolean | undefined;
    username: string;
}

export function FollowingSection({ isOwn, username }: FollowingSectionProps) {
    const { artists, loading, loadingMore, error, nextCursor, loadMore } = useFollowing(username, isOwn);

    if (isOwn === undefined) return null;

    return <section className="following" aria-labelledby="following-heading">
        <Typography variant="title" id="following-heading">Following</Typography>
        {loading ? <Typography variant="caption" className="section-status">Loading...</Typography>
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
                            return <Link
                                className="following-artist"
                                href={`/u/${artist.username}`}
                                key={artist.username}
                                aria-label={`View ${artist.name}'s profile`}
                            >
                                <Avatar user={artist} size="large" />
                                <Typography variant="label">{artist.name}</Typography>
                            </Link>;
                        })}
                        {loadingMore && <Typography variant="caption" className="section-status">Loading...</Typography>}
                        {!nextCursor && <Typography variant="label" className="sr-only">End of following list</Typography>}
                    </div>}
    </section>;
}
