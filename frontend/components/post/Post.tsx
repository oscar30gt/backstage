"use client";

import "./post.css";

import Link from "next/link";
import { type CSSProperties, useRef, useState } from "react";

import { FloatingPost } from "./floating-post/FloatingPost";
import { type PostMenuOptions, usePostMenu } from "./hooks/usePostMenu";
import { type PostData } from "./postData";
import { datesText, PostTicket } from "./PostTicket";

/**
 * Props for the `Post` component.
 */
export interface PostProps {

    /**
     * The post shown, e.g. `postData(post, author)` for one from the backend.
     */
    post: PostData;

    /**
     * What its "..." menu offers. Without it (e.g. in a preview), there's no menu.
     */
    menu?: PostMenuOptions;
}

/**
 * A post on the page, as a ticket (see `PostTicket`) with a "..." menu (see `usePostMenu`).
 * With `post.dateIds`, pressing it opens its concert, or when it's a tour, lifts it out of the
 * page with its dates (see `FloatingPost`).
 *
 * @example
 * <Post post={postData(post, name)} menu={{ owner: post.owner, viewer: "user", linkToArtist: true }} />
 * <Post post={preview} />
 */
export function Post({ post, menu }: PostProps) {

    const article = useRef<HTMLElement>(null);
    // Width of the post when it floated out of the page, `null` while it's on it
    const [floatingWidth, setFloatingWidth] = useState<number | null>(null);
    const { items, dialogs } = usePostMenu(post, menu);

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
                <PostTicket post={post} menuItems={items} />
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
                    <PostTicket post={post} />
                </article>
            </FloatingPost>}

            {dialogs}
        </>
    );
}
