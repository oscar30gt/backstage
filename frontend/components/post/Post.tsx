"use client";

import "./post.css";

import Link from "next/link";
import { type CSSProperties, useRef, useState } from "react";

import { useUserNames } from "@/hooks/useUserNames";
import { Format } from "@/lib/format";

import { CommentsSheet } from "./comments-sheet/CommentsSheet";
import { FloatingPost } from "./floating-post/FloatingPost";
import { usePostLike } from "./hooks/usePostLike";
import { type PostMenuOptions, usePostMenu } from "./hooks/usePostMenu";
import { type PostData } from "./postData";
import { datesText, PostTicket } from "./PostTicket";

/**
 * Props for the `Post` component.
 */
export interface PostProps {

    /**
     * The post shown, e.g. `postData(post)` for one from the backend.
     */
    post: PostData;

    /**
     * What its "..." menu offers. Without it (e.g. in a preview), there's no menu and it can't be
     * liked or commented on.
     */
    menu?: PostMenuOptions;
}

/**
 * A post on the page, as a ticket (see `PostTicket`) with a "..." menu (see `usePostMenu`), a
 * heart to like it (see `usePostLike`) and its comments count, which opens them (see `CommentsSheet`).
 * Its artists show by name, e.g. `"A, B & C"` (see `useUserNames`).
 * With `post.dateIds`, pressing it opens its concert, or when it's a tour, lifts it out of the
 * page with its dates (see `FloatingPost`).
 *
 * @example
 * <Post post={postData(post)} menu={{ owner: post.owner, viewer: "user" }} />
 * <Post post={preview} />
 */
export function Post({ post, menu }: PostProps) {

    const article = useRef<HTMLElement>(null);
    // Width of the post when it floated out of the page, `null` while it's on it
    const [floatingWidth, setFloatingWidth] = useState<number | null>(null);
    const names = useUserNames(post.artists);
    const author = Format.names(names);
    const { items, dialogs } = usePostMenu(post, menu, names);
    const like = usePostLike(post, menu?.viewer);
    const [commenting, setCommenting] = useState(false);
    // Comments that reply to none written or deleted here since it loaded
    const [commentsChange, setCommentsChange] = useState(0);
    // Both tickets show the likes and comments as they are now
    const shown = {
        ...post,
        liked: like.liked,
        likesCount: like.likesCount,
        commentsCount: Math.max(0, post.commentsCount + commentsChange),
    };

    const { dateIds = [] } = post;
    const style = { "--post-theme": post.theme, "--post-accent": "#fff" } as CSSProperties;

    return (
        <>
            <article ref={article} className="backstage-post" data-floating={floatingWidth !== null || undefined} style={style}>
                {/* Covers the ticket, under its menu: a concert opens its page, a tour floats */}
                {dateIds.length === 1 && <Link className="post-open" href={`/concert/${dateIds[0]}?postId=${post.id}`} aria-label={post.title} />}
                {dateIds.length > 1 && <button
                    type="button"
                    className="post-open"
                    aria-label={`${post.title}, ${datesText(post.datesCount)}`}
                    aria-haspopup="dialog"
                    onClick={() => setFloatingWidth(article.current?.offsetWidth ?? null)}
                />}
                <PostTicket
                    post={shown}
                    author={author}
                    menuItems={items}
                    onLike={menu && like.toggle}
                    popped={like.popped}
                    onComments={menu && (() => setCommenting(true))}
                />
            </article>

            {floatingWidth !== null && <FloatingPost
                postId={post.id}
                title={post.title}
                datesCount={post.datesCount}
                source={article}
                width={floatingWidth}
                onClose={() => setFloatingWidth(null)}
            >
                {/* The same ticket, without a menu: there's nothing to press on it */}
                <article className="backstage-post" style={style}>
                    <PostTicket post={shown} author={author} />
                </article>
            </FloatingPost>}

            {menu && commenting && <CommentsSheet
                post={post}
                owner={menu.owner}
                onCountChange={(change) => setCommentsChange((total) => total + change)}
                onClose={() => setCommenting(false)}
            />}

            {dialogs}
            {like.dialog}
        </>
    );
}
