import { Post } from "../../../../components/post/post";
import { Typography } from "../../../../components/typography/typography";
import type { PostRes } from "../../../../lib/api/types";
import { toPostProps } from "../_utils/posts";
import "./artistPosts.css";

/**
 * Props of `ArtistPosts`.
 */
export interface ArtistPostsProps {

    /**
     * Posts to show, `undefined` while loading.
     */
    posts: PostRes[] | undefined;

    /**
     * Name of the artist, shown on the tickets.
     */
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
        {posts.map((post) => <Post key={post.id} {...toPostProps(post, artistName)} />)}
    </div>;
}
