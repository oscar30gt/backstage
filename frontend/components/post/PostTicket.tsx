import { CommentIcon, EllipsisIcon, HeartIcon, SentIcon } from "@hugeicons/core-free-icons";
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
     * The `Menu.Item`s of its "..." menu. Without any, there's no menu.
     */
    menuItems?: ReactNode[];
}

/**
 * What's inside a post's ticket: its "..." menu, picture, title, author, dates count and stats
 * (comments, likes, shares). It only shows them: opening the post is up to `Post`. It goes
 * inside an `.backstage-post`, which gives it its shape and colors.
 *
 * @example
 * <article className="backstage-post"><PostTicket post={post} /></article>
 */
export function PostTicket({ post, menuItems = [] }: PostTicketProps) {

    const kind = post.datesCount === 1 ? "Concert" : "Tour";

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
                <p className="post-author">{`${kind} — ${post.author}`}</p>
                <p className="post-dates">{datesText(post.datesCount)}</p>
            </div>
            <div className="post-stats">
                <div className="post-stat">
                    <Icon icon={CommentIcon} />
                    <span>{Format.count(post.commentsCount)}</span>
                </div>
                <div className={`post-stat ${post.liked ? "liked" : ""}`}>
                    <Icon icon={HeartIcon} filled={post.liked} />
                    <span>{Format.count(post.likesCount)}</span>
                </div>
                <div className="post-stat">
                    <Icon icon={SentIcon} />
                    <span>{Format.count(post.sharesCount)}</span>
                </div>
            </div>
        </>
    );
}
