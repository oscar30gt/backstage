'use client';

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "../../../../components/avatar";
import { useFollowing } from "../../../../hooks/useFollowing";
import { Profiles, UserProfile } from "../../../../lib/users";

interface FollowingSectionProps {
    isOwn: boolean | undefined;
}

export function FollowingSection({ isOwn }: FollowingSectionProps) {
    const { artists, loading, loadingMore, error, nextCursor, loadMore } = useFollowing(isOwn === true);
    const [profiles, setProfiles] = useState<Record<string, UserProfile>>({});
    const requestedUsernames = useRef(new Set<string>());

    useEffect(() => {
        let current = true;
        const missing = artists.filter(artist => {
            if (requestedUsernames.current.has(artist.username)) return false;
            requestedUsernames.current.add(artist.username);
            return true;
        });
        if (missing.length === 0) return;

        Promise.all(missing.map(async artist => [artist.username, await Profiles.get(artist.username)] as const))
            .then(results => {
                if (!current) return;
                setProfiles(previous => {
                    const next = { ...previous };
                    for (const [username, profile] of results) {
                        if (profile) next[username] = profile;
                    }
                    return next;
                });
            })
            .catch(error => console.warn("Couldn't load followed artist profiles:", error));

        return () => { current = false; };
    }, [artists, profiles]);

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
