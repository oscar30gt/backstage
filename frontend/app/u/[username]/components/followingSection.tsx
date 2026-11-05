'use client';

import Link from "next/link";
import { Avatar } from "../../../../components/avatar";
import { useFollowing } from "../../../../hooks/useFollowing";

interface FollowingSectionProps {
    isOwn: boolean | undefined;
}

export function FollowingSection({ isOwn }: FollowingSectionProps) {
    const { artists, loading, loadingMore, error, nextCursor, loadMore } = useFollowing(isOwn === true);

    if (isOwn === undefined) return null;

    return <section className="following" aria-labelledby="following-heading">
        <h2 id="following-heading">Following</h2>
        {!isOwn ? <p className="section-status">Following is private.</p>
            : loading ? <p className="section-status">Loading...</p>
            : error && artists.length === 0 ? <p className="section-status">Couldn't load following.</p>
                : artists.length === 0 ? <p className="section-status">Not following any artists yet.</p>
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
                                <span>{artist.name}</span>
                            </Link>;
                        })}
                        {loadingMore && <span className="section-status">Loading...</span>}
                        {!nextCursor && <span className="sr-only">End of following list</span>}
                    </div>}
    </section>;
}
