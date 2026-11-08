import { Header } from "../../../../components/layout/header/header";
import { HeaderLogo } from "../../../../components/layout/header/headerLogo";
import { PostSkeleton } from "../../../../components/post/postSkeleton";
import { Skeleton } from "../../../../components/skeleton/skeleton";
import { FOLLOWING_SKELETONS, FollowingArtistSkeleton } from "./followingSection";

/**
 * Placeholder of a profile while it loads, before it's known whose it is: the header, the
 * avatar, name and username, the artists they follow and a post. Laid out like the profile
 * of a regular user, with the same sections' classes.
 *
 * @example
 * if (profile === undefined) return <div id="profile-page"><ProfileSkeleton /></div>;
 */
export function ProfileSkeleton() {

    return <>
        <Header><HeaderLogo /></Header>

        <main aria-busy="true" aria-label="Loading profile">
            <section className="profile-identity">
                <Skeleton radius="full" className="backstage-avatar" />
                <div className="identity-name-row">
                    <Skeleton text="headline" width="12rem" />
                </div>
                <Skeleton text="caption" width="6rem" />
            </section>

            <section className="following-section">
                <Skeleton text="title" width="8rem" className="profile-skeleton-heading" />
                <div className="following-list">
                    {Array.from({ length: FOLLOWING_SKELETONS }, (_, i) => <FollowingArtistSkeleton key={i} />)}
                </div>
            </section>

            <section className="liked-posts-section">
                <Skeleton text="title" width="9rem" className="profile-skeleton-heading" />
                <div className="liked-posts-list">
                    <PostSkeleton />
                </div>
            </section>
        </main>
    </>;
}
