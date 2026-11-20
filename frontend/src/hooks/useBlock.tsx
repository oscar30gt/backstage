"use client";

import { AlertCircleIcon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";

import { Notification } from "@/components/notification";
import { useIsLoggedIn } from "@/contexts/session-context";
import { API, ApiError } from "@/lib/api/endpoints";
import { errorMessage } from "@/lib/errors";

/**
 * What `useBlock` does once it's done.
 */
export interface BlockOptions {

    /**
     * Called once the user is blocked, e.g. to stop showing its posts.
     */
    onBlocked?: () => void;

    /**
     * Called once the user is unblocked.
     */
    onUnblocked?: () => void;
}

/** Clear message for the errors a block can run into, the rest keep the backend's message. */
function blockError(e: unknown): string {
    if (e instanceof ApiError) {
        if (e.status === 401) return "Log in to block users";
        if (e.status === 404) return "This user no longer exists";
    }
    return errorMessage(e);
}

/**
 * Hook that blocks or unblocks a user, asking first before blocking, then shows how it went as
 * notifications. A blocked user sees you as "User not found" and none of your content, and its
 * posts leave your feed and search. Blocking needs a session, so guests go to the login instead.
 *
 * @param username the user to block or unblock.
 * @param options what to do once it's done.
 * @returns
 * - `block`: asks to block the user, or goes to the login without a session.
 * - `unblock`: unblocks the user, without asking.
 * - `dialog`: the notifications open now, to render next to what opens them.
 *
 * @example
 * const blocking = useBlock("oscargt", { onBlocked: () => hide(post) });
 * <Menu.Item icon={UnavailableIcon} onSelect={blocking.block}>Block @oscargt</Menu.Item>
 * {blocking.dialog}
 */
export function useBlock(username: string, { onBlocked, onUnblocked }: BlockOptions = {}): {
    block: () => void;
    unblock: () => Promise<void>;
    dialog: ReactNode;
} {

    const router = useRouter();
    const loggedIn = useIsLoggedIn();
    const [confirming, setConfirming] = useState(false);
    // How it went, once sent
    const [result, setResult] = useState<{ label: string; failed: boolean } | null>(null);

    function block() {
        if (loggedIn === false) router.push("/login");
        else setConfirming(true);
    }

    async function sendBlock() {
        try {
            await API.blockUser(username);
        } catch (e) {
            // Already blocked: it's done all the same
            if (!(e instanceof ApiError && e.status === 409)) {
                setResult({ label: blockError(e), failed: true });
                return;
            }
        }
        setResult({ label: `@${username} has been blocked`, failed: false });
        onBlocked?.();
    }

    async function unblock() {
        try {
            await API.unblockUser(username);
        } catch (e) {
            // Not blocked any more: it's done all the same
            if (!(e instanceof ApiError && e.status === 409)) {
                setResult({ label: blockError(e), failed: true });
                return;
            }
        }
        setResult({ label: `@${username} has been unblocked`, failed: false });
        onUnblocked?.();
    }

    const dialog = <>
        {confirming && <Notification
            label={`Block @${username}? They won't see your profile or posts, and their posts will leave your feed.`}
            destructive
            modal
            buttons={[
                { label: "Cancel", variant: "secondary" },
                { label: "Block", onClick: sendBlock },
            ]}
            onClose={() => setConfirming(false)}
        />}

        {result && <Notification
            label={result.label}
            icon={result.failed ? AlertCircleIcon : CheckmarkCircle02Icon}
            destructive={result.failed}
            onClose={() => setResult(null)}
        />}
    </>;

    return { block, unblock, dialog };
}
