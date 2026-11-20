"use client";

import { AlertCircleIcon, Delete02Icon, Flag01Icon, UnavailableIcon, UserIcon } from "@hugeicons/core-free-icons";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";

import { Menu } from "@/components/menu";
import { Notification } from "@/components/notification";
import { useBlock } from "@/hooks/useBlock";
import { useReport } from "@/hooks/useReport";
import { API } from "@/lib/api/endpoints";
import { errorMessage } from "@/lib/errors";

import { type PostData } from "../postData";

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
     * Who is looking at it. Owners can delete it (see `onDeleted`), the rest can report it,
     * and logged in users block its artist.
     */
    viewer: PostViewer;

    /**
     * Username of the profile the post is shown on, whose link is left out: it's already shown.
     */
    currentProfile?: string;

    /**
     * Called once the post is deleted, to stop showing it. Without it, deleting isn't offered.
     */
    onDeleted?: () => void;

    /**
     * Called once its artist is blocked, e.g. to stop showing its posts in the feed.
     */
    onBlocked?: () => void;
}

/**
 * Hook that builds the "..." menu of a post: going to the profile of each of its artists (see
 * `PostData.artists`), blocking its artist (see `useBlock`), reporting it (see `useReport`), or deleting it
 * when it's yours.
 * Confirmations and results are shown as notifications.
 *
 * @param post the post it's for.
 * @param options what it offers, `undefined` for no menu.
 * @param names names of `post.artists`, in the same order.
 * @returns
 * - `items`: its `Menu.Item`s, empty when there's nothing to offer.
 * - `dialogs`: the notifications open now, to render next to the post.
 *
 * @example
 * const { items, dialogs } = usePostMenu(post, { owner, viewer: "user" }, names);
 */
export function usePostMenu(post: PostData, options: PostMenuOptions | undefined, names: string[]): { items: ReactNode[]; dialogs: ReactNode } {

    const router = useRouter();
    const report = useReport({ noun: "post", send: (reason) => API.reportPost(post.id, { reason }) });
    // The owner comes first in the artists of the post
    const owner = options?.owner ?? post.artists[0];
    const blocking = useBlock(owner, { onBlocked: options?.onBlocked });
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const [deleteError, setDeleteError] = useState("");

    if (!options) return { items: [], dialogs: null };
    const { viewer, currentProfile, onDeleted } = options;

    /** Deletes the post, then stops showing it. */
    async function deletePost() {
        try {
            await API.deletePost(post.id);
            onDeleted?.();
        } catch (e) {
            setDeleteError(errorMessage(e));
        }
    }

    const items = [
        ...post.artists.map((username, index) => username !== currentProfile && <Menu.Item
            key={`artist-${username}`}
            icon={UserIcon}
            onSelect={() => router.push(`/u/${username}`)}
        >{`See ${names[index] ?? username}'s Profile`}</Menu.Item>),
        viewer === "user" && <Menu.Item key="block" icon={UnavailableIcon} onSelect={blocking.block}>{`Block @${owner}`}</Menu.Item>,
        viewer !== "owner" && <Menu.Item key="report" icon={Flag01Icon} onSelect={report.open}>Report Post</Menu.Item>,
        viewer === "owner" && onDeleted && <Menu.Item key="delete" icon={Delete02Icon} onSelect={() => setConfirmingDelete(true)}>Delete Post</Menu.Item>,
    ].filter(Boolean);

    const dialogs = <>
        {blocking.dialog}
        {report.dialog}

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

        {deleteError && <Notification
            label={deleteError}
            icon={AlertCircleIcon}
            destructive
            onClose={() => setDeleteError("")}
        />}
    </>;

    return { items, dialogs };
}
