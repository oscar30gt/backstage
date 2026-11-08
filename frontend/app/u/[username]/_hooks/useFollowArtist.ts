import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { API } from "../../../../lib/api/endpoints";
import { errorMessage } from "../../../../lib/errors";

/** What `useFollowArtist` returns. */
export type FollowArtist = ReturnType<typeof useFollowArtist>;

/**
 * Whether the logged in user follows an artist, and their followers count, which changes
 * along with it.
 *
 * @param username artist to follow.
 * @param loggedIn whether there's a session. Without one, following goes to the login.
 * @param initialFollowers followers count the artist was loaded with.
 * @returns
 * - `following`: `undefined` while loading.
 * - `followers`: followers count, kept up to date when following or unfollowing.
 * - `busy`: while a follow or unfollow is being sent.
 * - `error`: why the last one failed, empty if it didn't.
 * - `toggle`: follows, or unfollows if already following.
 *
 * @example
 * const follow = useFollowArtist(profile.username, me !== null, artist.followers);
 */
export function useFollowArtist(username: string, loggedIn: boolean, initialFollowers: number) {
    const router = useRouter();
    const [following, setFollowing] = useState<boolean>();
    const [followers, setFollowers] = useState(initialFollowers);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!loggedIn) {
            setFollowing(false);
            return;
        }
        let current = true;
        API.checkFollow(username)
            .then(({ following: loaded }) => { if (current) setFollowing(loaded); })
            .catch(() => { if (current) setFollowing(false); });
        return () => { current = false; };
    }, [loggedIn, username]);

    async function toggle() {
        if (!loggedIn) {
            router.push("/login");
            return;
        }
        setBusy(true);
        setError("");
        try {
            if (following) await API.unfollowArtist(username);
            else await API.followArtist(username);
            setFollowing(!following);
            setFollowers(count => Math.max(0, count + (following ? -1 : 1)));
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    }

    return { following, followers, busy, error, toggle };
}
