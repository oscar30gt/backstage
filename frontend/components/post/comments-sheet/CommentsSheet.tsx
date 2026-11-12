"use client";

import "./commentsSheet.css";

import { type CSSProperties, useEffect, useRef, useState } from "react";

import { CommentSkeleton } from "@/components/comment";
import { Sheet } from "@/components/sheet";
import { Typography } from "@/components/typography";
import { useNearEnd } from "@/hooks/useNearEnd";
import { usePagedList } from "@/hooks/usePagedList";
import { useLoggedUser } from "@/hooks/useLoggedUser";
import { API } from "@/lib/api/endpoints";
import { type CommentRes } from "@/lib/api/types";

import { type PostData } from "../postData";
import { CommentField } from "./CommentField";
import { CommentsContext, type CommentsState, shownComments } from "./commentsContext";
import { CommentThread } from "./CommentThread";
import { focusInPlace } from "./useFieldOverKeyboard";

/** Comments that stand in for the list while it loads. */
const SKELETONS = 3;

/**
 * Props for the `CommentsSheet` component.
 */
export interface CommentsSheetProps {

    /**
     * The post whose comments are shown.
     */
    post: PostData;

    /**
     * Username of the post's artist.
     */
    owner: string;

    /**
     * Called with `+1` or `-1` when a comment that replies to none is written or deleted, to
     * keep the post's count right.
     */
    onCountChange: (change: number) => void;

    /**
     * Called once it has slid away. Stop rendering it in it.
     */
    onClose: () => void;
}

/**
 * Sheet with the comments of a post, oldest first, loading more as it's scrolled, each with its
 * replies (see `CommentThread`). A field fixed at the bottom of the screen writes one (see
 * `CommentField`); pressing a comment makes it reply to it.
 *
 * Render it when it should open, and stop rendering it in `onClose`.
 *
 * @example
 * {commenting && <CommentsSheet post={post} owner="artist" onCountChange={add} onClose={() => setCommenting(false)} />}
 */
export function CommentsSheet({ post, owner, onCountChange, onClose }: CommentsSheetProps) {

    const me = useLoggedUser();
    const field = useRef<HTMLTextAreaElement>(null);
    const [added, setAdded] = useState<Record<string, CommentRes[]>>({});
    const [deleted, setDeleted] = useState<CommentRes[]>([]);
    const [opened, setOpenedIds] = useState<number[]>([]);
    const [replyingTo, setReplyingTo] = useState<CommentRes | null>(null);
    // Comment just sent, scrolled to once it shows
    const [sent, setSent] = useState<number | null>(null);
    // Height of the field over the end of the list, which leaves that room under it
    const [fieldHeight, setFieldHeight] = useState(0);

    const { items, loading, nextCursor, error, loadMore } = usePagedList<CommentRes, number>(
        `comments:${post.id}`,
        async (after) => {
            const page = await API.listPostComments(post.id, { after });
            return { items: page.comments, nextCursor: page.nextCursor };
        },
        "Couldn't load the comments",
    );
    const comments = shownComments(items, added.root, deleted);
    const end = useNearEnd(loadMore, !!nextCursor && !error, [loadMore, items.length]);

    useEffect(() => {
        if (sent !== null) document.getElementById(`comment-${sent}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, [sent]);

    function setOpened(id: number, open: boolean) {
        setOpenedIds((ids) => open ? [...ids.filter((other) => other !== id), id] : ids.filter((other) => other !== id));
    }

    /** Shows a comment just sent: at the end of its list, opening the comment it replies to. */
    function showSent(comment: CommentRes) {
        const key = comment.parent === null ? "root" : String(comment.parent);
        setAdded((lists) => ({ ...lists, [key]: [...(lists[key] ?? []), comment] }));
        if (comment.parent === null) onCountChange(1);
        else setOpened(comment.parent, true);
        setReplyingTo(null);
        setSent(comment.id);
    }

    const state: CommentsState = {
        postOwner: owner,
        me,
        added,
        deleted,
        opened,
        setOpened,
        replyTo(comment) {
            setReplyingTo(comment);
            focusInPlace(field.current);
        },
        onDeleted(comment) {
            setDeleted((list) => [...list, comment]);
            if (comment.parent === null) onCountChange(-1);
            if (replyingTo?.id === comment.id) setReplyingTo(null);
        },
    };

    /** The list, or what's shown instead. */
    function content() {
        if (loading) return <div className="comments-list" aria-busy="true" aria-label="Loading comments">
            {Array.from({ length: SKELETONS }, (_, i) => <CommentSkeleton key={i} />)}
        </div>;
        if (error && comments.length === 0) return <Typography variant="caption" align="center" className="comments-status">Couldn't load the comments.</Typography>;
        if (comments.length === 0) return <Typography variant="caption" align="center" className="comments-status">No comments yet.</Typography>;

        return (
            <div className="comments-list">
                {comments.map((comment) => <CommentThread key={comment.id} comment={comment} />)}
                {nextCursor && !error && <>
                    <div ref={end} aria-hidden="true" />
                    <CommentSkeleton />
                </>}
                {error && <Typography variant="caption" align="center" className="comments-status">Couldn't load more comments.</Typography>}
            </div>
        );
    }

    return (
        <Sheet
            title="Post Comments"
            resizable
            onClose={onClose}
            footer={<CommentField
                postId={post.id}
                enabled={post.commentsEnabled}
                me={me}
                replyingTo={replyingTo}
                onCancelReply={() => setReplyingTo(null)}
                onSent={showSent}
                onHeightChange={setFieldHeight}
                inputRef={field}
            />}
        >
            <CommentsContext.Provider value={state}>
                {content()}
            </CommentsContext.Provider>
            {/* Room for the field, so the last comment can be scrolled out from under it */}
            <div className="comments-field-room" style={{ "--comment-field-height": `${fieldHeight}px` } as CSSProperties} aria-hidden="true" />
        </Sheet>
    );
}
