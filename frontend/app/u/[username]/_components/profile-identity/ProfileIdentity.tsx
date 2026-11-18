import "./profileIdentity.css";

import { Avatar } from "@/components/avatar";
import { Typography } from "@/components/typography";
import { type UserRes } from "@/lib/api/types";
import { Format } from "@/lib/format";

/**
 * Props for the `ProfileIdentity` component.
 */
export interface ProfileIdentityProps {

    /**
     * Whose profile it is.
     */
    user: UserRes;

    /**
     * Followers of an artist, shown under the username. Artists also get the artist badge
     * and a bigger name. Leave it out for regular users.
     */
    followers?: number;

    /**
     * Called by the followers count, which can only be pressed with it, e.g. to list them.
     */
    onFollowersPress?: () => void;
}

/**
 * Top of a profile: avatar, name and username, plus the artist badge and followers of an artist.
 *
 * @example
 * <ProfileIdentity user={profile} />
 * <ProfileIdentity user={profile} followers={follow.followers} />
 * <ProfileIdentity user={profile} followers={artist.followers} onFollowersPress={showFollowers} />
 */
export function ProfileIdentity({ user, followers, onFollowersPress }: ProfileIdentityProps) {

    const artist = followers !== undefined;
    const followersText = artist ? `${Format.count(followers)} ${followers === 1 ? "follower" : "followers"}` : "";

    return (
        <section className="profile-identity" data-artist={artist || undefined}>
            <Avatar user={user} />
            {/* Artists' badge comes after the name (CSS), glued to its last word */}
            <Typography variant="headline" align="center" className="identity-name">{user.name}</Typography>
            {artist && <span className="backstage-sr-only">Artist</span>}
            <Typography variant="caption" bold align="center" className="identity-username">{`@${user.username}`}</Typography>
            {artist && (onFollowersPress
                ? <button type="button" className="identity-followers" aria-haspopup="dialog" onClick={onFollowersPress}>
                    <Typography variant="caption" bold as="span">{followersText}</Typography>
                </button>
                : <Typography variant="caption" bold align="center">{followersText}</Typography>)}
        </section>
    );
}
