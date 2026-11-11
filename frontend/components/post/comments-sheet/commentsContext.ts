"use client";

import { createContext, useContext } from "react";

import { type AccountRes, type CommentRes } from "@/lib/api/types";

/**
 * What every comment of a `CommentsSheet` shares: who is looking, and the comments written or
 * deleted since it opened, shown without loading the lists again.
 */
export interface CommentsState {

    /**
     * Username of the post's artist, who gets the badge and can delete any comment.
     */
    postOwner: string;

    /**
     * The logged in user, `null` when logged out, `undefined` while loading.
     */
    me: AccountRes | null | undefined;

    /**
     * Comments written since it opened, by the id of the comment they reply to (`"root"` for
     * none), in the order they were written.
     */
    added: Record<string, CommentRes[]>;

    /**
     * Comments deleted since it opened.
     */
    deleted: CommentRes[];

    /**
     * Ids of the comments whose replies show.
     */
    opened: number[];

    /**
     * Shows or hides the replies of a comment.
     */
    setOpened: (id: number, open: boolean) => void;

    /**
     * Makes the field reply to a comment, and focuses it.
     */
    replyTo: (comment: CommentRes) => void;

    /**
     * Stops showing a comment once it's deleted.
     */
    onDeleted: (comment: CommentRes) => void;
}

/** Shares a `CommentsSheet`'s state with its comments, see `useComments`. */
export const CommentsContext = createContext<CommentsState | null>(null);

/**
 * Hook that gives the state of the `CommentsSheet` it's used in.
 *
 * @example
 * const { replyTo } = useComments();
 */
export function useComments(): CommentsState {
    const comments = useContext(CommentsContext);
    if (!comments) throw new Error("useComments must be used inside a CommentsSheet");
    return comments;
}

/**
 * The comments to show of a list: the loaded ones, then those written since that aren't
 * loaded yet, without the deleted ones.
 */
export function shownComments(loaded: CommentRes[], added: CommentRes[] = [], deleted: CommentRes[]) {
    const loadedIds = new Set(loaded.map((comment) => comment.id));
    const deletedIds = new Set(deleted.map((comment) => comment.id));
    return [...loaded, ...added.filter((comment) => !loadedIds.has(comment.id))]
        .filter((comment) => !deletedIds.has(comment.id));
}
