import { Post } from "../../../../components/post/post";
import { Typography } from "../../../../components/typography/typography";
import { useLikedPosts } from "../_hooks/useLikedPosts";
import { toPostProps } from "../_utils/posts";
import "./likedPostsSection.css";

/** Distance from the end of the list, in pixels, at which the next page loads. */
const LOAD_MORE_DISTANCE = 120;

/**
 * Props of `LikedPostsSection`.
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
}

/**
 * Posts a user likes, as tickets in a list that loads more as it's scrolled.
 *
 * @example
 * <LikedPostsSection isOwn username={profile.username} />
 */
export function LikedPostsSection({ isOwn, username }: LikedPostsSectionProps) {

    const { posts, loading, loadingMore, nextCursor, error, loadMore } = useLikedPosts(username, isOwn);

    /** What's shown under the title. */
    function content() {
        if (isOwn === undefined) return null;
        if (loading) return <Typography variant="caption" className="section-status">Loading...</Typography>;
        if (error && posts.length === 0) return <Typography variant="caption" className="section-status">Couldn't load liked posts.</Typography>;
        if (posts.length === 0) return <Typography variant="caption" className="section-status">No liked posts yet.</Typography>;

        return <div
            className="liked-posts-list"
            onScroll={(event) => {
                const element = event.currentTarget;
                if (element.scrollTop + element.clientHeight >= element.scrollHeight - LOAD_MORE_DISTANCE) loadMore();
            }}
        >
            {posts.map((post) => <Post key={post.id} {...toPostProps(post, post.owner)} />)}
            {loadingMore && <Typography variant="caption" className="section-status">Loading...</Typography>}
            {error && posts.length > 0 && <Typography variant="caption" className="section-status">Couldn't load more liked posts.</Typography>}
            {!nextCursor && <Typography variant="label" className="backstage-sr-only">End of liked posts</Typography>}
        </div>;
    }

    return <section className="liked-posts-section" aria-labelledby="liked-posts-heading">
        <Typography variant="title" id="liked-posts-heading">Liked Posts</Typography>
        {content()}
    </section>;
}
