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
     * Username of the artist, shown first on the posts that mention them.
     */
    username: string;

    /**
     * Who is looking at them: the artist (who can delete the ones they made), another user or
     * someone logged out.
     */
    viewer: PostViewer;
}

/**
 * Posts of an artist as tickets: the ones they made, and the ones that mention them, shown as if
 * they had made them too (with their name first).
 *
 * @example
 * <ArtistPosts posts={posts} username={profile.username} viewer="owner" />
 */
export function ArtistPosts({ posts, username, viewer }: ArtistPostsProps) {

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
                post={postData(post, username)}
                menu={{
                    owner: post.owner,
                    // Only the artist that made a post can delete it, not the ones it mentions
                    viewer: viewer === "owner" && post.owner !== username ? "user" : viewer,
                    currentProfile: username,
                    onDeleted: () => setDeleted((ids) => [...ids, post.id]),
                }}
            />)}
        </div>
    );
}
