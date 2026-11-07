import { Avatar } from "../../../../components/avatar";
import { Typography } from "../../../../components/typography";
import type { UserRes } from "../../../../lib/api/types";

/** Followers counts in short, e.g. `20M`. */
const COUNT = new Intl.NumberFormat(undefined, { notation: "compact" });

interface ProfileIdentityProps {

    /** Whose profile it is. */
    user: UserRes;

    /**
     * Followers of an artist, shown under the username. Artists also get the bigger
     * avatar and name. Leave it out for regular users.
     */
    followers?: number;
}

/**
 * Top of a profile: avatar, name and username, plus the followers of an artist.
 *
 * @example
 * <ProfileIdentity user={profile} />
 * <ProfileIdentity user={profile} followers={follow.followers} />
 */
export function ProfileIdentity({ user, followers }: ProfileIdentityProps) {
    const artist = followers !== undefined;

    return <section className="identity" data-artist={artist || undefined}>
        <Avatar user={user} />
        <Typography variant="headline" align="center">{user.name}</Typography>
        <Typography variant="caption" bold align="center" className="username">{`@${user.username}`}</Typography>
        {artist && <Typography variant="caption" bold align="center">{`${COUNT.format(followers)} ${followers === 1 ? "follower" : "followers"}`}</Typography>}
    </section>;
}
