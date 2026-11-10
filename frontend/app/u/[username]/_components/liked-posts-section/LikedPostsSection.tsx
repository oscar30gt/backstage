import "./likedPostsSection.css";

import { useEffect, useRef } from "react";

import { Post, postData, PostSkeleton, PostSkeletons } from "@/components/post";
import { Typography } from "@/components/typography";

import { useLikedPosts } from "../../_hooks/useLikedPosts";

/** Distance from the end of the list, in pixels, at which the next page loads as the page scrolls. */
const LOAD_MORE_DISTANCE = 120;

/**
 * Props for the `LikedPostsSection` component.
 */
export interface LikedPostsSectionProps {

    /**
     * Whether it's the logged in user's own profile. Only the title is shown while it's `undefined`.
     */
    isOwn: boolean | undefined;

    /**
     * User whose likes are shown.
     */
    username: string;

    /**
     * Whether someone is logged in, so they can report the posts.
     */
    loggedIn: boolean;
}

/**
 * Posts a user likes, as tickets in a list that loads more as the page scrolls down to its end.
 *
 * @example
 * <LikedPostsSection isOwn username={profile.username} loggedIn />
 */
export function LikedPostsSection({ isOwn, username, loggedIn }: LikedPostsSectionProps) {

    const { posts, loading, loadingMore, nextCursor, error, loadMore } = useLikedPosts(username, isOwn);
    // Sits after the last post: once it's near the screen, the next page loads
    const end = useRef<HTMLDivElement>(null);

    // Watched again after each page, so a page too short to fill the screen loads the next one too.
    // Not after an error, which would keep failing
    useEffect(() => {
        const element = end.current;
        if (!element || !nextCursor || error) return;
        const observer = new IntersectionObserver(
            ([entry]) => { if (entry.isIntersecting) loadMore(); },
            { rootMargin: `0px 0px ${LOAD_MORE_DISTANCE}px` },
        );
        observer.observe(element);
        return () => observer.disconnect();
    }, [loadMore, nextCursor, error, posts.length]);

    /** What's shown under the title. */
    function content() {
        if (isOwn === undefined) return null;
        if (loading) return <div className="liked-posts-list" aria-busy="true" aria-label="Loading liked posts">
            <PostSkeletons count={2} />
        </div>;
        if (error && posts.length === 0) return <Typography variant="caption" className="section-status">Couldn't load liked posts.</Typography>;
        if (posts.length === 0) return <Typography variant="caption" className="section-status">No liked posts yet.</Typography>;

        return (
            <div className="liked-posts-list">
                {posts.map((post) => <Post
                    key={post.id}
                    post={postData(post, post.owner)}
                    menu={{
                        owner: post.owner,
                        // Your own posts among your likes can't be reported
                        viewer: isOwn && post.owner === username ? "owner" : loggedIn ? "user" : "guest",
                        linkToArtist: true,
                    }}
                />)}
                {loadingMore && <PostSkeleton />}
                {nextCursor && <div ref={end} aria-hidden="true" />}
                {error && posts.length > 0 && <Typography variant="caption" className="section-status">Couldn't load more liked posts.</Typography>}
                {!nextCursor && <Typography variant="label" className="backstage-sr-only">End of liked posts</Typography>}
            </div>
        );
    }

    return (
        <section className="liked-posts-section" aria-labelledby="liked-posts-heading">
            <Typography variant="title" id="liked-posts-heading">Liked Posts</Typography>
            {content()}
        </section>
    );
}
