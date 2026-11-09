import "./profileIdentity.css";

import Image from "next/image";

import { Avatar } from "@/components/avatar";
import { Typography } from "@/components/typography";
import { type UserRes } from "@/lib/api/types";
import { Format } from "@/lib/format";

import artistBadge from "../../../../../assets/artist-badge.png";

/**
 * Props for the `ProfileIdentity` component.
 */
export interface ProfileIdentityProps {

    /**
     * Whose profile it is.
     */
    user: UserRes;

    /**
     * Followers of an artist, shown under the username. Artists also get the bigger
     * avatar and name. Leave it out for regular users.
     */
    followers?: number;
}

/**
 * Top of a profile: avatar, name and username, plus the artist badge and followers of an artist.
 *
 * @example
 * <ProfileIdentity user={profile} />
 * <ProfileIdentity user={profile} followers={follow.followers} />
 */
export function ProfileIdentity({ user, followers }: ProfileIdentityProps) {

    const artist = followers !== undefined;

    return (
        <section className="profile-identity" data-artist={artist || undefined}>
            <Avatar user={user} />
            <div className="identity-name-row">
                <Typography variant="headline" align="center" className="identity-name">{user.name}</Typography>
                {artist && <Image src={artistBadge} alt="Artist" title="Artist" className="identity-artist-badge" />}
            </div>
            <Typography variant="caption" bold align="center" className="identity-username">{`@${user.username}`}</Typography>
            {artist && <Typography variant="caption" bold align="center">{`${Format.count(followers)} ${followers === 1 ? "follower" : "followers"}`}</Typography>}
        </section>
    );
}
