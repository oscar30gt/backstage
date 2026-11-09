import "./artistPosts.css";

import { useState } from "react";

import { Post, postData, PostSkeletons, type PostViewer } from "@/components/post";
import { Typography } from "@/components/typography";
import { type PostRes } from "@/lib/api/types";

/**
 * Props for the `ArtistPosts` component.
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

    return (
        <div className="artist-posts">
            {shown.map((post) => <Post
                key={post.id}
                post={postData(post, artistName)}
                menu={{
                    owner: post.owner,
                    viewer,
                    linkToArtist: false,
                    onDeleted: () => setDeleted((ids) => [...ids, post.id]),
                }}
            />)}
        </div>
    );
}
