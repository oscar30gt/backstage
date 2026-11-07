import { Post } from "../../../../components/post/post";
import { Typography } from "../../../../components/typography";
import type { PostRes } from "../../../../lib/api/types";

interface ArtistPostsProps {

    /** Posts to show, `undefined` while loading. */
    posts: PostRes[] | undefined;

    /** Name of the artist, shown on the tickets. */
    artistName: string;
}

/**
 * Posts of an artist as tickets.
 *
 * @example
 * <ArtistPosts posts={posts} artistName={profile.name} />
 */
export function ArtistPosts({ posts, artistName }: ArtistPostsProps) {
    if (!posts) return <Typography variant="caption" className="section-status">Loading announcements...</Typography>;
    if (posts.length === 0) return <Typography variant="caption" className="section-status">No announcements yet.</Typography>;

    return <div className="artist-posts">
        {posts.map(post => <Post
            key={post.id}
            postId={post.id}
            imageUrl={post.bannerUrl ?? ""}
            theme={post.themeColor}
            title={post.title}
            author={artistName}
            datesCount={post.dates}
            commentsEnabled={post.commentsEnabled}
            commentsCount={post.comments}
            liked={post.liked}
            likesCount={post.likes}
            sharesCount={0}
        />)}
    </div>;
}
