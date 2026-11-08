import type { PostRes } from "../../lib/api/types";
import type { PostProps } from "./post";

/**
 * Props of the `Post` that shows a post from the backend.
 *
 * @param post the post, as the backend gives it.
 * @param author name shown on the ticket, e.g. the artist's.
 */
export function toPostProps(post: PostRes, author: string): Omit<PostProps, "menuItems"> {
    return {
        postId: post.id,
        imageUrl: post.bannerUrl ?? "",
        theme: post.themeColor,
        title: post.title,
        author,
        datesCount: post.dates.length,
        dateIds: post.dates,
        commentsEnabled: post.commentsEnabled,
        commentsCount: post.comments,
        liked: post.liked,
        likesCount: post.likes,
        sharesCount: 0,
    };
}
