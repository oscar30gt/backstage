import { CSSProperties, ReactNode } from "react";
import { CommentIcon, EllipsisIcon, HeartIcon, SentIcon } from "@hugeicons/core-free-icons";
import { Format } from "../../lib/format";
import { Icon } from "../icon/icon";
import { Menu } from "../menu/menu";
import "./post.css";

/**
 * Props of `Post`.
 */
export interface PostProps {

    /**
     * Number that identifies this post in the database.
     */
    postId: number;

    /**
     * Cover image of the post.
     */
    imageUrl: string;

    /**
     * Color theme of the post.
     * Color must match the color of the cover image, but instead of calculating
     * it each time, we cache it in the database for performance reasons.
     */
    theme: string;

    /**
     * Title of the post.
     */
    title: string;

    /**
     * Author of the post. Used for display purposes only, not for linking to the author's profile.
     */
    author: string;

    /**
     * Number of dates in the post. If 1, the post is a concert, otherwise it's a tour.
     */
    datesCount: number;

    /**
     * Whether comments are enabled for this post. If false, the comments count is always 0.
     */
    commentsEnabled: boolean;

    /**
     * Number of comments in the post. Typically 0 if comments are disabled.
     */
    commentsCount: number;

    /**
     * Whether the current user has liked this post.
     */
    liked: boolean;

    /**
     * Number of likes in the post.
     */
    likesCount: number;

    /**
     * Number of shares in the post.
     */
    sharesCount: number;

    /**
     * The `Menu.Item`s of the "..." menu. Without them (e.g. in a preview), there's no menu.
     */
    menuItems?: ReactNode;
}

/**
 * Ticket-like post, with a picture, title, author, dates count, and stats (comments, likes, shares).
 */
export function Post({
    postId,
    imageUrl,
    theme,
    title,
    author,
    datesCount,
    commentsEnabled,
    commentsCount,
    liked,
    likesCount,
    sharesCount,
    menuItems,
}: PostProps) {

    const authorText = datesCount === 1 ? `Concert — ${author}` : `Tour — ${author}`;
    const datesText = datesCount === 1 ? "1 date" : `${datesCount} dates`;

    return <article
        className="backstage-post"
        style={{
            "--post-theme": theme,
            "--post-accent": "#fff",
        } as CSSProperties}
    >
        <div className="post-toolbar">
            {menuItems && <Menu.Root>
                <Menu.Trigger>
                    <button type="button" className="post-menu-button" aria-label="Post menu" title="Post menu">
                        <Icon icon={EllipsisIcon} />
                    </button>
                </Menu.Trigger>
                <Menu.Content>
                    {menuItems}
                </Menu.Content>
            </Menu.Root>}
        </div>
        <img src={imageUrl || null} alt="" className="post-image" />
        <div className="post-info">
            <p className="post-title">{title}</p>
            <p className="post-author">{authorText}</p>
            <p className="post-dates">{datesText}</p>
        </div>
        <div className="post-stats">
            <div className="post-stat">
                <Icon icon={CommentIcon} />
                <span>{Format.count(commentsCount)}</span>
            </div>
            <div className={`post-stat ${liked ? "liked" : ""}`}>
                <Icon icon={HeartIcon} filled={liked} />
                <span>{Format.count(likesCount)}</span>
            </div>
            <div className="post-stat">
                <Icon icon={SentIcon} />
                <span>{Format.count(sharesCount)}</span>
            </div>
        </div>
    </article>;
}