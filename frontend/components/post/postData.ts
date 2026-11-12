import { type PostRes } from "@/lib/api/types";

/**
 * What a post's ticket shows (see `Post`).
 */
export interface PostData {

    /**
     * Id of the post in the database.
     */
    id: number;

    /**
     * Cover picture, empty for none.
     */
    imageUrl: string;

    /**
     * Color of the ticket, taken from the cover when the post was made (saved, so it isn't
     * worked out each time).
     */
    theme: string;

    /**
     * Title of the post.
     */
    title: string;

    /**
     * Usernames of its artists, in the order they're shown, e.g. `"A, B & C"`: the artist that
     * made it and the ones it mentions. Their names are shown, not links (see `Post`).
     */
    artists: string[];

    /**
     * How many dates it has: 1 is a concert, more a tour.
     */
    datesCount: number;

    /**
     * Ids of the dates, by start time. Pressing the post opens the concert of the only one, or
     * floats the post out of the page with all of them. Without them (e.g. in a preview), it
     * doesn't open.
     */
    dateIds?: number[];

    /**
     * Number of comments that reply to none.
     */
    commentsCount: number;

    /**
     * Whether users can comment on it.
     */
    commentsEnabled: boolean;

    /**
     * Whether the logged in user likes it.
     */
    liked: boolean;

    /**
     * Number of likes.
     */
    likesCount: number;

    /**
     * Number of shares.
     */
    sharesCount: number;
}

/**
 * What the ticket of a post from the backend shows.
 *
 * @param post the post, as the backend gives it.
 * @param featured artist shown first when the post mentions them, e.g. on their profile, as if
 * they had made it. Otherwise the artist that made it goes first, then the mentioned ones.
 *
 * @example
 * <Post post={postData(post)} />
 * <Post post={postData(post, profile.username)} />
 */
export function postData(post: PostRes, featured?: string): PostData {
    const mentions = post.mentions.filter((username) => username !== post.owner);
    const artists = featured && mentions.includes(featured)
        ? [featured, post.owner, ...mentions.filter((username) => username !== featured)]
        : [post.owner, ...mentions];

    return {
        id: post.id,
        imageUrl: post.bannerUrl ?? "",
        theme: post.themeColor,
        title: post.title,
        artists,
        datesCount: post.dates.length,
        dateIds: post.dates,
        commentsCount: post.comments,
        commentsEnabled: post.commentsEnabled,
        liked: post.liked,
        likesCount: post.likes,
        sharesCount: 0,
    };
}
