"use client";

import {
    AlertCircleIcon,
    ArrowTurnBackwardIcon,
    CheckmarkCircle02Icon,
    Delete02Icon,
    Flag01Icon,
    UserIcon,
} from "@hugeicons/core-free-icons";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";

import { Menu } from "@/components/menu";
import { Notification } from "@/components/notification";
import { API, ApiError } from "@/lib/api/endpoints";
import { type CommentRes } from "@/lib/api/types";
import { errorMessage } from "@/lib/errors";

import { useComments } from "../comments-sheet/commentsContext";
import { REPORT_REASONS } from "./usePostMenu";

/** Clear message for the errors a report can run into, the rest keep the backend's message. */
function reportError(e: unknown): string {
    if (e instanceof ApiError) {
        if (e.status === 401) return "Log in to report comments";
        if (e.status === 404) return "This comment no longer exists";
        if (e.status === 409) return "You already reported this comment";
    }
    return errorMessage(e);
}

/**
 * Hook that builds the "..." menu of a comment in a `CommentsSheet`: replying to it, going to
 * its author's profile, reporting it, or deleting it for its author, the post's artist and
 * admins. Confirmations and results are shown as notifications.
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
    const [reporting, setReporting] = useState(false);
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    // How the report or the delete went, once sent
    const [result, setResult] = useState<{ label: string; failed: boolean } | null>(null);

    const own = me?.username === comment.author;
    const canDelete = !!me && (own || me.username === postOwner || me.isAdmin);

    /** Shows the report reasons. Reporting needs a session, so without one it goes to the login. */
    function openReport() {
        if (!me) router.push("/login");
        else setReporting(true);
    }

    /** Sends the report with the picked reason, then says how it went. */
    async function report(reason: string) {
        try {
            await API.reportComment(comment.id, { reason });
            setResult({ label: "The comment has been reported", failed: false });
        } catch (e) {
            setResult({ label: reportError(e), failed: true });
        }
    }

    /** Deletes the comment and its replies, then stops showing them. */
    async function deleteComment() {
        try {
            await API.deleteComment(comment.id);
            onDeleted(comment);
        } catch (e) {
            setResult({ label: errorMessage(e), failed: true });
        }
    }

    const items = [
        <Menu.Item key="reply" icon={ArrowTurnBackwardIcon} onSelect={() => replyTo(comment)}>Reply</Menu.Item>,
        <Menu.Item key="profile" icon={UserIcon} onSelect={() => router.push(`/u/${comment.author}`)}>View Profile</Menu.Item>,
        !own && <Menu.Item key="report" icon={Flag01Icon} onSelect={openReport}>Report Comment</Menu.Item>,
        canDelete && <Menu.Item key="delete" icon={Delete02Icon} onSelect={() => setConfirmingDelete(true)}>Delete Comment</Menu.Item>,
    ].filter(Boolean);

    const dialogs = <>
        {reporting && <Notification
            label="Why are you reporting this comment?"
            modal
            buttons={[
                ...REPORT_REASONS.map((reason) => ({ label: reason, onClick: () => report(reason) })),
                { label: "Cancel", variant: "secondary" as const },
            ]}
            onClose={() => setReporting(false)}
        />}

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

        {result && <Notification
            label={result.label}
            icon={result.failed ? AlertCircleIcon : CheckmarkCircle02Icon}
            destructive={result.failed}
            onClose={() => setResult(null)}
        />}
    </>;

    return { items, dialogs };
}
