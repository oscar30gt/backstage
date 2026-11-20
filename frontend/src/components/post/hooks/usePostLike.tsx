"use client";

import { AlertCircleIcon } from "@hugeicons/core-free-icons";
import { useRouter } from "next/navigation";
import { type ReactNode, useRef, useState } from "react";

import { Notification } from "@/components/notification";
import { API, ApiError } from "@/lib/api/endpoints";
import { errorMessage } from "@/lib/errors";

import { type PostData } from "../postData";
import { type PostViewer } from "./usePostMenu";

/** Clear message for the errors a like can run into, the rest keep the backend's message. */
function likeError(e: unknown): string {
    if (e instanceof ApiError) {
        if (e.status === 401) return "Log in to like posts";
        if (e.status === 404) return "This post no longer exists";
    }
    return errorMessage(e);
}

/**
 * Hook that likes and unlikes a post. It's optimistic: the heart and count change at once, and go
 * back if the backend fails. Quick presses don't each send a request: only one is sent at a time,
 * and the last state pressed is the one kept.
 *
 * @param post the post it's for, with its likes as loaded.
 * @param viewer who is looking at it. Guests go to the login instead.
 * @returns
 * - `liked`: whether the logged in user likes it, as shown.
 * - `likesCount`: its likes count, as shown.
 * - `popped`: whether it was just liked by a press, to play its animation.
 * - `toggle`: likes it, or unlikes it if already liked.
 * - `dialog`: the error notification open now, to render next to the post.
 *
 * @example
 * const like = usePostLike(post, "user");
 */
export function usePostLike(post: PostData, viewer: PostViewer | undefined) {

    const router = useRouter();
    const [liked, setLiked] = useState(post.liked);
    const [popped, setPopped] = useState(false);
    const [error, setError] = useState("");
    // What the backend has, what was last pressed, and whether a request is on its way
    const confirmed = useRef(post.liked);
    const wanted = useRef(post.liked);
    const sending = useRef(false);

    // Taken from `liked`, so going back on it puts the count back too
    const likesCount = Math.max(0, post.likesCount + Number(liked) - Number(post.liked));

    /** Sends what was pressed until the backend has it, or goes back to what it has on an error. */
    async function sync() {
        if (sending.current) return;
        sending.current = true;
        while (wanted.current !== confirmed.current) {
            const like = wanted.current;
            try {
                if (like) await API.likePost(post.id);
                else await API.unlikePost(post.id);
                confirmed.current = like;
            } catch (e) {
                // 409: the backend already had it so
                if (e instanceof ApiError && e.status === 409) {
                    confirmed.current = like;
                    continue;
                }
                wanted.current = confirmed.current;
                setLiked(confirmed.current);
                setPopped(false);
                setError(likeError(e));
            }
        }
        sending.current = false;
    }

    function toggle() {
        if (viewer === "guest") {
            router.push("/login");
            return;
        }
        wanted.current = !wanted.current;
        setLiked(wanted.current);
        setPopped(wanted.current);
        sync();
    }

    const dialog: ReactNode = error && <Notification
        label={error}
        icon={AlertCircleIcon}
        destructive
        onClose={() => setError("")}
    />;

    return { liked, likesCount, popped, toggle, dialog };
}
