import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { SHARED_POST_PARAM } from "@/components/post";
import { usePostCache } from "@/contexts/post-cache-context";
import { type PostRes } from "@/lib/api/types";

/**
 * Hook that opens the post of a shared link, `/?post=id` (see `usePostShare`): a concert goes to
 * its page, replacing the feed in the history; a tour is given to be shown first in the feed.
 * The param is then taken out of the URL, so the post isn't opened again, e.g. coming back from a
 * concert of the tour.
 *
 * @returns the shared tour, `null` if there's none (no param, or no such post), or `undefined`
 * while it loads, or while going to the concert.
 *
 * @example
 * const shared = useSharedPost();
 */
export function useSharedPost() {

    const router = useRouter();
    const { load } = usePostCache();
    const [post, setPost] = useState<PostRes | null>();

    useEffect(() => {
        const url = new URL(window.location.href);
        const id = Number(url.searchParams.get(SHARED_POST_PARAM));
        if (!Number.isInteger(id) || id <= 0) {
            setPost(null);
            return;
        }

        let current = true;
        load(id).then((shared) => {
            if (!current) return;
            if (shared?.dates.length === 1) {
                router.replace(`/concert/${shared.dates[0]}`);
                return;
            }
            url.searchParams.delete(SHARED_POST_PARAM);
            window.history.replaceState(null, "", url);
            setPost(shared);
        });
        return () => { current = false; };
    }, [router, load]);

    return post;
}
