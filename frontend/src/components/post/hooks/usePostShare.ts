import { useState } from "react";

import { shareLink } from "@/lib/share";

import { type PostData } from "../postData";

/** Param of the feed's URL with a shared post, `/?post=id`. */
export const SHARED_POST_PARAM = "post";

/** Time, in milliseconds, the share button shows that the link was copied. */
const COPIED_MS = 1600;

/**
 * Hook that shares a post's link, `/?post=id`: the feed opens it (see `useSharedPost`).
 *
 * @param post the post it's for.
 * @returns
 * - `share`: shares its link, with the device's share sheet or copying it (see `shareLink`).
 * - `copied`: whether the link was just copied, to show it on the button.
 *
 * @example
 * const { share, copied } = usePostShare(post);
 */
export function usePostShare(post: PostData) {

    const [copied, setCopied] = useState(false);

    async function share() {
        const url = `${window.location.origin}/?${SHARED_POST_PARAM}=${post.id}`;
        try {
            if (await shareLink(url, post.title) !== "copied") return;
            setCopied(true);
            setTimeout(() => setCopied(false), COPIED_MS);
        } catch (e) {
            console.error("Couldn't share the post:", e);
        }
    }

    return { share, copied };
}
