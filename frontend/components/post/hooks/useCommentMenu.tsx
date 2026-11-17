"use client";

import {
    AlertCircleIcon,
    ArrowTurnBackwardIcon,
    Delete02Icon,
    Flag01Icon,
    UnavailableIcon,
    UserIcon,
} from "@hugeicons/core-free-icons";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";

import { Menu } from "@/components/menu";
import { Notification } from "@/components/notification";
import { useBlock } from "@/hooks/useBlock";
import { useReport } from "@/hooks/useReport";
import { API } from "@/lib/api/endpoints";
import { type CommentRes } from "@/lib/api/types";
import { errorMessage } from "@/lib/errors";

import { useComments } from "../comments-sheet/commentsContext";

/**
 * Hook that builds the "..." menu of a comment in a `CommentsSheet`: replying to it, going to
 * its author's profile, blocking its author (see `useBlock`), reporting it (see `useReport`), or deleting it
 * for its author, the post's artist and admins. Confirmations and results are shown as notifications.
 *
 * @param comment the comment it's for.
 * @returns
 * - `items`: its `Menu.Item`s.
 * - `dialogs`: the notifications open now, to render next to the comment.
 *
 * @example
 * const { items, dialogs } = useCommentMenu(comment);
 */
export function useCommentMenu(comment: CommentRes): { items: ReactNode[]; dialogs: ReactNode } {

    const router = useRouter();
    const { me, postOwner, replyTo, onDeleted } = useComments();
    const report = useReport({ noun: "comment", send: (reason) => API.reportComment(comment.id, { reason }) });
    const blocking = useBlock(comment.author);
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const [deleteError, setDeleteError] = useState("");

    const own = me?.username === comment.author;
    const canDelete = !!me && (own || me.username === postOwner || me.isAdmin);

    /** Deletes the comment and its replies, then stops showing them. */
    async function deleteComment() {
        try {
            await API.deleteComment(comment.id);
            onDeleted(comment);
        } catch (e) {
            setDeleteError(errorMessage(e));
        }
    }

    const items = [
        <Menu.Item key="reply" icon={ArrowTurnBackwardIcon} onSelect={() => replyTo(comment)}>Reply</Menu.Item>,
        <Menu.Item key="profile" icon={UserIcon} onSelect={() => router.push(`/u/${comment.author}`)}>View Profile</Menu.Item>,
        !!me && !own && <Menu.Item key="block" icon={UnavailableIcon} onSelect={blocking.block}>{`Block @${comment.author}`}</Menu.Item>,
        !own && <Menu.Item key="report" icon={Flag01Icon} onSelect={report.open}>Report Comment</Menu.Item>,
        canDelete && <Menu.Item key="delete" icon={Delete02Icon} onSelect={() => setConfirmingDelete(true)}>Delete Comment</Menu.Item>,
    ].filter(Boolean);

    const dialogs = <>
        {blocking.dialog}
        {report.dialog}

        {confirmingDelete && <Notification
            label={comment.replies > 0 ? "Delete this comment and its replies? This can't be undone." : "Delete this comment? This can't be undone."}
            destructive
            modal
            buttons={[
                { label: "Cancel", variant: "secondary" },
                { label: "Delete", onClick: deleteComment },
            ]}
            onClose={() => setConfirmingDelete(false)}
        />}

        {deleteError && <Notification
            label={deleteError}
            icon={AlertCircleIcon}
            destructive
            onClose={() => setDeleteError("")}
        />}
    </>;

    return { items, dialogs };
}
