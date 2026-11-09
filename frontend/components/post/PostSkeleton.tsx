// Its shape is the post's
import "./post.css";
import "./postSkeleton.css";

import { Skeleton } from "@/components/skeleton";

/**
 * Props for the `PostSkeletons` component.
 */
export interface PostSkeletonsProps {

    /**
     * How many posts it stands for.
     */
    count: number;
}

/**
 * Placeholder of a `Post` while it loads: a ticket with square corners and the same notches at
 * the top and bottom, its picture, title, author, dates and stats as lighter shapes. It's as
 * big as the post, so nothing moves when it loads, and it takes the same sizing rules.
 *
 * @example
 * {posts === undefined && <PostSkeleton />}
 */
export function PostSkeleton() {
    return <Skeleton radius="none" className="backstage-post-skeleton"/>
}

/**
 * Several `PostSkeleton`s, for a list of posts that's loading.
 *
 * @example
 * if (posts === undefined) return <div className="artist-posts"><PostSkeletons count={2} /></div>;
 */
export function PostSkeletons({ count }: PostSkeletonsProps) {
    return Array.from({ length: count }, (_, i) => <PostSkeleton key={i} />);
}
