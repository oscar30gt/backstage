"use client";

import "./post.css";

import Link from "next/link";
import { type CSSProperties, useEffect, useRef, useState } from "react";

import { useUserNames } from "@/contexts/user-cache-context";
import { Format } from "@/lib/format";

import { CommentsSheet } from "./comments-sheet/CommentsSheet";
import { FloatingPost } from "./floating-post/FloatingPost";
import { usePostLike } from "./hooks/usePostLike";
import { type PostMenuOptions, usePostMenu } from "./hooks/usePostMenu";
import { usePostShare } from "./hooks/usePostShare";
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
     * liked, commented on or shared.
     */
    menu?: PostMenuOptions;

    /**
     * Whether a tour floats out of the page with its dates as soon as it shows, e.g. when its link
     * was shared. Only read when it first shows.
     */
    open?: boolean;
}

/**
 * A post on the page, as a ticket (see `PostTicket`) with a "..." menu (see `usePostMenu`), a
 * heart to like it (see `usePostLike`), its comments count, which opens them (see `CommentsSheet`),
 * and a share icon, which shares its link (see `usePostShare`).
 * Its artists show by name, e.g. `"A, B & C"` (see `useUserNames`).
 * With `post.dateIds`, pressing it opens its concert, or when it's a tour, lifts it out of the
 * page with its dates (see `FloatingPost`).
 *
 * @example
 * <Post post={postData(post)} menu={{ owner: post.owner, viewer: "user" }} />
 * <Post post={preview} />
 */
export function Post({ post, menu, open = false }: PostProps) {

    const article = useRef<HTMLElement>(null);
    // Width of the post when it floated out of the page, `null` while it's on it
    const [floatingWidth, setFloatingWidth] = useState<number | null>(null);
    const names = useUserNames(post.artists);
    const author = Format.names(names);
    const { items, dialogs } = usePostMenu(post, menu, names);
    const like = usePostLike(post, menu?.viewer);
    const { share, copied } = usePostShare(post);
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

    // Both tickets can be pressed the same way: the one on the page and the floating one
    const ticket = {
        post: shown,
        author,
        menuItems: items,
        onLike: menu && like.toggle,
        popped: like.popped,
        onComments: menu && (() => setCommenting(true)),
        onShare: menu && share,
        copied,
    };

    const { dateIds = [] } = post;
    const tour = dateIds.length > 1;
    const style = { "--post-theme": post.theme, "--post-accent": "#fff" } as CSSProperties;

    /** Lifts it out of the page with its dates, as big as it is on it. */
    function float() {
        setFloatingWidth(article.current?.offsetWidth ?? null);
    }

    // Only when it first shows, so it doesn't open again after closing it
    useEffect(() => {
        if (open && tour) float();
    }, []);

    return (
        <>
            <article ref={article} className="backstage-post" data-floating={floatingWidth !== null || undefined} style={style}>
                {/* Covers the ticket, under its menu: a concert opens its page, a tour floats */}
                {dateIds.length === 1 && <Link className="post-open" href={`/concert/${dateIds[0]}`} aria-label={post.title} />}
                {tour && <button
                    type="button"
                    className="post-open"
                    aria-label={`${post.title}, ${datesText(post.datesCount)}`}
                    aria-haspopup="dialog"
                    onClick={float}
                />}
                <PostTicket {...ticket} />
            </article>

            {floatingWidth !== null && <FloatingPost
                postId={post.id}
                title={post.title}
                datesCount={post.datesCount}
                source={article}
                width={floatingWidth}
                onClose={() => setFloatingWidth(null)}
            >
                {/* The same ticket, with the same buttons, but nothing over it: pressing it closes it */}
                <article className="backstage-post" style={style}>
                    <PostTicket {...ticket} />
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
