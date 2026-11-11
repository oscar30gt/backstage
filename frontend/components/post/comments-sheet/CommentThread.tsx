"use client";

import { useState } from "react";

import { Comment } from "@/components/comment";
import { Typography } from "@/components/typography";
import { usePagedList } from "@/hooks/usePagedList";
import { useProfile } from "@/hooks/useProfile";
import { API } from "@/lib/api/endpoints";
import { type CommentRes } from "@/lib/api/types";

import { useCommentMenu } from "../hooks/useCommentMenu";
import { shownComments, useComments } from "./commentsContext";

/**
 * Props for the `CommentThread` component.
 */
export interface CommentThreadProps {

    /**
     * The comment shown, with its replies under it.
     */
    comment: CommentRes;
}

/**
 * A comment of a `CommentsSheet` with everything around it: its author (loaded once, see
 * `useProfile`), its menu, and its replies, loaded the first time they're shown and kept after
 * that. Each reply is another `CommentThread`, so they nest as deep as they go.
 *
 * @example
 * {comments.map((comment) => <CommentThread key={comment.id} comment={comment} />)}
 */
export function CommentThread({ comment }: CommentThreadProps) {

    const { postOwner, added, deleted, opened, setOpened, replyTo } = useComments();
    const [author] = useProfile(comment.author);
    const { items, dialogs } = useCommentMenu(comment);

    const open = opened.includes(comment.id);
    // Loaded the first time they show, and kept when hidden again
    const [requested, setRequested] = useState(open);
    if (open && !requested) setRequested(true);

    const replies = usePagedList<CommentRes, number>(
        requested ? `replies:${comment.id}` : null,
        async (after) => {
            const page = await API.listReplies(comment.id, { after });
            return { items: page.replies, nextCursor: page.nextCursor };
        },
        "Couldn't load the replies",
    );

    const mine = added[comment.id] ?? [];
    const shown = shownComments(replies.items, mine, deleted);
    const deletedHere = deleted.filter((other) => other.parent === comment.id).length;
    const count = Math.max(0, comment.replies + mine.length - deletedHere, shown.length);

    return (
        <>
            <Comment
                comment={comment}
                author={author}
                artist={comment.author === postOwner}
                menuItems={items}
                onPress={() => replyTo(comment)}
                repliesCount={count}
                open={open}
                onOpenChange={(next) => setOpened(comment.id, next)}
                loadingReplies={requested && (replies.loading || replies.loadingMore)}
                onMore={replies.nextCursor && !replies.error ? replies.loadMore : undefined}
            >
                {shown.map((reply) => <CommentThread key={reply.id} comment={reply} />)}
                {replies.error && <Typography variant="caption">Couldn't load the replies.</Typography>}
            </Comment>
            {dialogs}
        </>
    );
}
