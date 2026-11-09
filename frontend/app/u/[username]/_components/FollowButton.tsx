"use client";

import { StarIcon } from "@hugeicons/core-free-icons";

import { HeaderToggle } from "@/components/layout";

import { type FollowArtist } from "../_hooks/useFollowArtist";

/** Color of the star while following. */
const FOLLOWING_ACCENT = "#f9da60";

/**
 * Props for the `FollowButton` component.
 */
export interface FollowButtonProps {

    /**
     * State from `useFollowArtist`.
     */
    follow: FollowArtist;
}

/**
 * Star of the header that follows or unfollows an artist, yellow while following.
 *
 * @example
 * <Header><FollowButton follow={follow} /></Header>
 */
export function FollowButton({ follow }: FollowButtonProps) {

    return (
        <HeaderToggle
            icon={StarIcon}
            pressedFilled
            label={follow.following ? "Unfollow artist" : "Follow artist"}
            accent={FOLLOWING_ACCENT}
            pressed={follow.following === true}
            disabled={follow.busy || follow.following === undefined}
            onToggle={follow.toggle}
        />
    );
}
