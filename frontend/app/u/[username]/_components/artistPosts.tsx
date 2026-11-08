import { useState } from "react";
import { toPostProps } from "../../../../components/post/postProps";
import { PostSkeletons } from "../../../../components/post/postSkeleton";
import { PostViewer, PostWithMenu } from "../../../../components/post/postWithMenu";
import { Typography } from "../../../../components/typography/typography";
import type { PostRes } from "../../../../lib/api/types";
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

    /**
     * Who is looking at them: the artist (who can delete them), another user or someone logged out.
     */
    viewer: PostViewer;
}

/**
 * Posts of an artist as tickets.
 *
 * @example
 * <ArtistPosts posts={posts} artistName={profile.name} viewer="owner" />
 */
export function ArtistPosts({ posts, artistName, viewer }: ArtistPostsProps) {

    // Posts deleted from here, hidden without loading the list again
    const [deleted, setDeleted] = useState<number[]>([]);
    const shown = posts?.filter((post) => !deleted.includes(post.id));

    if (!shown) return <div className="artist-posts" aria-busy="true" aria-label="Loading announcements">
        <PostSkeletons count={2} />
    </div>;
    if (shown.length === 0) return <Typography variant="caption" className="section-status">No announcements yet.</Typography>;

    return <div className="artist-posts">
        {shown.map((post) => <PostWithMenu
            key={post.id}
            post={toPostProps(post, artistName)}
            owner={post.owner}
            viewer={viewer}
            linkToArtist={false}
            onDeleted={() => setDeleted((ids) => [...ids, post.id])}
        />)}
    </div>;
}
