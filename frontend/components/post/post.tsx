import { CommentIcon, EllipsisIcon, HeartIcon, SentIcon } from "@hugeicons/core-free-icons";
import { Icon } from "../icon";
import { Menu } from "../menu/menu";
import "./post.css";

/** Followers counts in short, e.g. `20M`. */
const COUNT = new Intl.NumberFormat(undefined, { notation: "compact" });

/**
 * Props of `Post`.
 */
export interface PostProps {
    postId: number;
    imageUrl: string;
    theme: string; // Color could be calculated from the image, 
    // but as that is a heavy operation and many posts 
    // are shown at once, we cache it in the database.
    title: string;
    author: string;
    datesCount: number;
    commentsEnabled: boolean;
    commentsCount: number;
    liked: boolean;
    likesCount: number;
    sharesCount: number;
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
}: PostProps) {

    const titleText = title;
    const authorText = datesCount === 1 ? `Concert — ${author}` : `Tour — ${author}`;
    const datesText = datesCount === 1 ? "1 date" : `${datesCount} dates`;

    return <article
        className="backstage-post"
        style={{
            "--post-theme": theme,
            "--post-accent": "#fff",
        } as React.CSSProperties}
    >
        <div className="post-toolbar">
            <Menu.Root>
                <Menu.Trigger>
                    <button type="button" className="post-menu-button" aria-label="Post menu" title="Post menu">
                        <Icon icon={EllipsisIcon} />
                    </button>
                </Menu.Trigger>
                <Menu.Content>
                    <Menu.Item>Share</Menu.Item>
                    <Menu.Item>Report</Menu.Item>
                </Menu.Content>
            </Menu.Root>
        </div>
        <img src={imageUrl} alt="" className="post-image" />
        <div className="post-info">
            <p className="post-title">{titleText}</p>
            <p className="post-author">{authorText}</p>
            <p className="post-dates">{datesText}</p>
        </div>
        <div className="post-stats">
            <div className="post-stat">
                <Icon icon={CommentIcon} />
                <span>{COUNT.format(commentsCount)}</span>
            </div>
            <div className={`post-stat ${liked ? "liked" : ""}`}>
                <Icon icon={HeartIcon} filled={liked} />
                <span>{COUNT.format(likesCount)}</span>
            </div>
            <div className="post-stat">
                <Icon icon={SentIcon} />
                <span>{COUNT.format(sharesCount)}</span>
            </div>
        </div>
    </article>;
}