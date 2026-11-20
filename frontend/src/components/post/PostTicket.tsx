import { MessageCircleIcon, EllipsisIcon, HeartIcon, SendIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { type ReactNode } from "react";

import { Icon } from "@/components/icon";
import { Menu } from "@/components/menu";
import { Format } from "@/lib/format";

import { type PostData } from "./postData";

/**
 * How many dates a post has, e.g. `"1 date"` or `"3 dates"`.
 */
export function datesText(count: number) {
    return count === 1 ? "1 date" : `${count} dates`;
}

/**
 * Props for the `PostTicket` component.
 */
export interface PostTicketProps {

    /**
     * The post shown.
     */
    post: PostData;

    /**
     * Names of its artists, e.g. `"A, B & C"` (see `PostData.artists`).
     */
    author: string;

    /**
     * The `Menu.Item`s of its "..." menu. Without any, there's no menu.
     */
    menuItems?: ReactNode[];

    /**
     * Called by its heart, to like or unlike it (see `usePostLike`). Without it, the heart can't be pressed.
     */
    onLike?: () => void;

    /**
     * Whether it was just liked by a press, which plays the heart's animation.
     */
    popped?: boolean;

    /**
     * Called by its comments count, to show them. Without it, it can't be pressed.
     */
    onComments?: () => void;

    /**
     * Called by its share icon, to share its link (see `usePostShare`). Without it, it can't be pressed.
     */
    onShare?: () => void;

    /**
     * Whether its link was just copied, which shows a tick instead of the share icon.
     */
    copied?: boolean;
}

/**
 * What's inside a post's ticket: its "..." menu, picture, title, author, dates count and stats
 * (comments and likes counts, and the share icon, as shares aren't counted). It only shows them: opening, liking, commenting and sharing are up to `Post`.
 * It goes inside an `.backstage-post`, which gives it its shape and colors.
 *
 * @example
 * <article className="backstage-post"><PostTicket post={post} author={author} /></article>
 * <PostTicket post={post} author={author} onLike={like.toggle} popped={like.popped} onComments={openComments} onShare={share} />
 */
export function PostTicket({ post, author, menuItems = [], onLike, popped = false, onComments, onShare, copied = false }: PostTicketProps) {

    const kind = post.datesCount === 1 ? "Concert" : "Tour";
    const comments = <>
        <span className="post-stat-icon"><Icon icon={MessageCircleIcon} size="l" /></span>
        <span>{Format.count(post.commentsCount)}</span>
    </>;
    const shareIcon = <span className="post-stat-icon"><Icon icon={copied ? Tick02Icon : SendIcon} size="l" /></span>;
    const likes = <>
        <span className="post-stat-icon"><Icon icon={HeartIcon} size="l" filled={post.liked} /></span>
        <span>{Format.count(post.likesCount)}</span>
    </>;

    return (
        <>
            <div className="post-toolbar">
                {menuItems.length > 0 && <Menu.Root>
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
            <img src={post.imageUrl || null} alt="" className="post-image" />
            <div className="post-info">
                <p className="post-title">{post.title}</p>
                <p className="post-author">{`${kind} — ${author}`}</p>
                <p className="post-dates">{datesText(post.datesCount)}</p>
            </div>
            <div className="post-stats">
                {onComments
                    ? <button
                        type="button"
                        className="post-stat post-stat-button"
                        aria-label={`Comments, ${Format.count(post.commentsCount)}`}
                        aria-haspopup="dialog"
                        onClick={onComments}
                    >{comments}</button>
                    : <div className="post-stat">{comments}</div>}
                {onLike
                    ? <button
                        type="button"
                        className="post-stat post-stat-button post-like"
                        aria-label={`Like, ${Format.count(post.likesCount)}`}
                        aria-pressed={post.liked}
                        data-liked={post.liked || undefined}
                        data-popped={popped || undefined}
                        onClick={onLike}
                    >{likes}</button>
                    : <div className="post-stat" data-liked={post.liked || undefined}>{likes}</div>}
                {onShare
                    ? <button
                        type="button"
                        className="post-stat post-stat-button"
                        aria-label={copied ? "Link copied" : "Share"}
                        title={copied ? "Link copied" : "Share"}
                        onClick={onShare}
                    >{shareIcon}</button>
                    : <div className="post-stat">{shareIcon}</div>}
            </div>
        </>
    );
}
