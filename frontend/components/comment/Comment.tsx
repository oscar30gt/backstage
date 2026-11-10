"use client";

import "./comment.css";

import { ArrowDown01Icon, ArrowUp01Icon, EllipsisIcon } from "@hugeicons/core-free-icons";
import Image from "next/image";
import { type ReactNode, useState } from "react";

import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { Menu } from "@/components/menu";
import { Skeleton } from "@/components/skeleton";
import { Typography } from "@/components/typography";
import { type CommentRes, type UserRes } from "@/lib/api/types";
import { Format } from "@/lib/format";

import artistBadge from "../../assets/artist-badge.png";

/**
 * Props for the `Comment` component.
 */
export interface CommentProps {

    /**
     * The comment shown: its text and when it was written.
     */
    comment: CommentRes;

    /**
     * Who wrote it, `undefined` while loading (its username shows meanwhile), or `null` if
     * it couldn't be loaded.
     */
    author: UserRes | null | undefined;

    /**
     * Shows the artist badge next to the name, e.g. on the comments of the post's own artist.
     */
    artist?: boolean;

    /**
     * The `Menu.Item`s of its "..." menu. Without any, there's no menu.
     */
    menuItems?: ReactNode[];

    /**
     * Called when the comment (not its replies) is pressed, e.g. to reply to it.
     */
    onPress?: () => void;

    /**
     * How many replies it has. With any, a button shows or hides them (`children`).
     */
    repliesCount?: number;

    /**
     * Whether its replies show. Leave it out for the comment to keep it on its own, closed at first.
     */
    open?: boolean;

    /**
     * Called when its replies are shown or hidden.
     */
    onOpenChange?: (open: boolean) => void;

    /**
     * Whether its replies are loading, shown under the ones there are.
     */
    loadingReplies?: boolean;

    /**
     * Called by a "Show more replies" button after them. Without it, there's no such button.
     */
    onMore?: () => void;

    /**
     * Its replies, as more `Comment`s: they show indented under it while it's open, and can have
     * their own, as deep as they go.
     */
    children?: ReactNode;
}

/**
 * A comment: avatar, name (with the artist badge for artists), how long ago it was written, its
 * "..." menu and its text. Its replies go inside it as more `Comment`s, indented along a line,
 * shown or hidden by the "N replies" and "Collapse" buttons. It only shows them: loading them is
 * up to whoever renders it, when `onOpenChange` says they're shown.
 *
 * Each one has the id `comment-<id>`, to scroll to it.
 *
 * @example
 * <Comment comment={comment} author={user} repliesCount={2} onOpenChange={loadReplies}>
 *     {replies.map((reply) => <Comment key={reply.id} comment={reply} author={users[reply.author]} />)}
 * </Comment>
 */
export function Comment({
    comment,
    author,
    artist = false,
    menuItems = [],
    onPress,
    repliesCount = 0,
    open: controlledOpen,
    onOpenChange,
    loadingReplies = false,
    onMore,
    children,
}: CommentProps) {

    const [ownOpen, setOwnOpen] = useState(false);
    const open = controlledOpen ?? ownOpen;

    function setOpen(next: boolean) {
        setOwnOpen(next);
        onOpenChange?.(next);
    }

    const name = author?.name || `@${comment.author}`;

    return (
        <article className="backstage-comment" id={`comment-${comment.id}`} aria-label={`Comment by ${name}`}>
            <div className="comment-main">
                {/* Pressing it replies, which the menu also offers to keyboards */}
                <div className="comment-body" data-pressable={onPress ? true : undefined} onClick={onPress}>
                    <div className="comment-header">
                        <Avatar user={author === null ? { username: comment.author, name: comment.author, avatarUrl: null } : author} />
                        <div className="comment-meta">
                            <div className="comment-name-row">
                                <Typography variant="label" bold className="comment-name">{name}</Typography>
                                {artist && <Image src={artistBadge} alt="Artist" title="Artist" className="comment-artist-badge" />}
                            </div>
                            <Typography variant="caption" className="comment-time">{Format.timeAgo(comment.creationDate)}</Typography>
                        </div>
                    </div>
                    <Typography className="comment-content">{comment.content}</Typography>
                </div>

                {menuItems.length > 0 && <Menu.Root>
                    <Menu.Trigger>
                        <button type="button" className="comment-menu-button" aria-label="Comment menu" title="Comment menu">
                            <Icon icon={EllipsisIcon} />
                        </button>
                    </Menu.Trigger>
                    <Menu.Content>
                        {menuItems}
                    </Menu.Content>
                </Menu.Root>}
            </div>

            {repliesCount > 0 && !open && <button type="button" className="comment-toggle" aria-expanded={false} onClick={() => setOpen(true)}>
                <Icon icon={ArrowDown01Icon} size="s" />
                <Typography variant="label" bold>{repliesCount === 1 ? "1 reply" : `${Format.count(repliesCount)} replies`}</Typography>
            </button>}

            {repliesCount > 0 && open && <>
                <div className="comment-replies">
                    {children}
                    {loadingReplies && <CommentSkeleton />}
                    {onMore && !loadingReplies && <button type="button" className="comment-toggle" onClick={onMore}>
                        <Icon icon={ArrowDown01Icon} size="s" />
                        <Typography variant="label" bold>Show more replies</Typography>
                    </button>}
                </div>
                <button type="button" className="comment-toggle" aria-expanded onClick={() => setOpen(false)}>
                    <Icon icon={ArrowUp01Icon} size="s" />
                    <Typography variant="label" bold>Collapse</Typography>
                </button>
            </>}
        </article>
    );
}

/**
 * Placeholder of a `Comment` while it loads: its avatar, name and a couple of lines of text.
 *
 * @example
 * {comments === undefined && <CommentSkeleton />}
 */
export function CommentSkeleton() {
    return (
        <div className="backstage-comment" aria-hidden="true">
            <div className="comment-header">
                <Avatar user={undefined} />
                <div className="comment-meta">
                    <Skeleton text="label" width="7rem" />
                    <Skeleton text="caption" width="3.5rem" />
                </div>
            </div>
            <div className="comment-skeleton-text">
                <Skeleton text="body" />
                <Skeleton text="body" width="65%" />
            </div>
        </div>
    );
}
