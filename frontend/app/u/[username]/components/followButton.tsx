'use client';

import { StarIcon } from "@hugeicons/core-free-icons";
import { HeaderToggle } from "../../../../components/layout/header/headerToggle";
import type { FollowArtist } from "../hooks/useFollowArtist";

/**
 * Star of the header that follows or unfollows an artist, yellow while following.
 *
 * @param follow state from `useFollowArtist`.
 *
 * @example
 * <Header><FollowButton follow={follow} /></Header>
 */
export function FollowButton({ follow }: { follow: FollowArtist }) {
    return <HeaderToggle
        icon={StarIcon}
        pressedFilled
        label={follow.following ? "Unfollow artist" : "Follow artist"}
        accent="#f9da60"
        pressed={follow.following === true}
        disabled={follow.busy || follow.following === undefined}
        onToggle={follow.toggle}
    />;
}
