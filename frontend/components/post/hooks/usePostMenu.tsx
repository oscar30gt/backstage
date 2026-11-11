"use client";

import { AlertCircleIcon, CheckmarkCircle02Icon, Delete02Icon, Flag01Icon, UserIcon } from "@hugeicons/core-free-icons";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";

import { Menu } from "@/components/menu";
import { Notification } from "@/components/notification";
import { API, ApiError } from "@/lib/api/endpoints";
import { errorMessage } from "@/lib/errors";

import { type PostData } from "../postData";

/** Reasons offered when reporting a post or a comment, sent as the report's reason. */
export const REPORT_REASONS = [
    "Offensive Content",
    "Spam or Scam",
    "False Information",
    "Other",
];

/** Clear message for the errors a report can run into, the rest keep the backend's message. */
function reportError(e: unknown): string {
    if (e instanceof ApiError) {
        if (e.status === 401) return "Log in to report posts";
        if (e.status === 404) return "This post no longer exists";
        if (e.status === 409) return "You already reported this post";
    }
    return errorMessage(e);
}

/**
 * Who is looking at a post: the artist that made it, another logged in user, or someone logged out.
 */
export type PostViewer = "owner" | "user" | "guest";

/**
 * What the "..." menu of a `Post` offers.
 */
export interface PostMenuOptions {

    /**
     * Username of the artist that made the post.
     */
    owner: string;

    /**
     * Who is looking at it. Owners can delete it (see `onDeleted`), the rest can report it.
     */
    viewer: PostViewer;

    /**
     * Whether to offer going to the artist's profile. Off on that profile, where it's already shown.
     */
    linkToArtist: boolean;

    /**
     * Called once the post is deleted, to stop showing it. Without it, deleting isn't offered.
     */
    onDeleted?: () => void;
}

/**
 * Hook that builds the "..." menu of a post: going to the artist's profile, reporting it, or deleting it when
 * it's yours. Confirmations and results are shown as notifications.
 *
 * @param post the post it's for.
 * @param options what it offers, `undefined` for no menu.
 * @returns
 * - `items`: its `Menu.Item`s, empty when there's nothing to offer.
 * - `dialogs`: the notifications open now, to render next to the post.
 *
 * @example
 * const { items, dialogs } = usePostMenu(post, { owner, viewer: "user", linkToArtist: true });
 */
export function usePostMenu(post: PostData, options: PostMenuOptions | undefined): { items: ReactNode[]; dialogs: ReactNode } {

    const router = useRouter();
    const [reporting, setReporting] = useState(false);
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    // How the report or the delete went, once sent
    const [result, setResult] = useState<{ label: string; failed: boolean } | null>(null);

    if (!options) return { items: [], dialogs: null };
    const { owner, viewer, linkToArtist, onDeleted } = options;

    /** Shows the report reasons. Reporting needs a session, so without one it goes to the login. */
    function openReport() {
        if (viewer === "guest") router.push("/login");
        else setReporting(true);
    }

    /** Sends the report with the picked reason, then says how it went. */
    async function report(reason: string) {
        try {
            await API.reportPost(post.id, { reason });
            setResult({ label: "The post has been reported", failed: false });
        } catch (e) {
            setResult({ label: reportError(e), failed: true });
        }
    }

    /** Deletes the post, then stops showing it. */
    async function deletePost() {
        try {
            await API.deletePost(post.id);
            onDeleted?.();
        } catch (e) {
            setResult({ label: errorMessage(e), failed: true });
        }
    }

    const items = [
        linkToArtist && <Menu.Item key="artist" icon={UserIcon} onSelect={() => router.push(`/u/${owner}`)}>View Artist's Profile</Menu.Item>,
        viewer !== "owner" && <Menu.Item key="report" icon={Flag01Icon} onSelect={openReport}>Report Post</Menu.Item>,
        viewer === "owner" && onDeleted && <Menu.Item key="delete" icon={Delete02Icon} onSelect={() => setConfirmingDelete(true)}>Delete Post</Menu.Item>,
    ].filter(Boolean);

    const dialogs = <>
        {reporting && <Notification
            label="Why are you reporting this post?"
            modal
            buttons={[
                ...REPORT_REASONS.map((reason) => ({ label: reason, onClick: () => report(reason) })),
                { label: "Cancel", variant: "secondary" as const },
            ]}
            onClose={() => setReporting(false)}
        />}

        {confirmingDelete && <Notification
            label={`Delete "${post.title}"? This can't be undone.`}
            destructive
            modal
            buttons={[
                { label: "Cancel", variant: "secondary" },
                { label: "Delete", onClick: deletePost },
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
