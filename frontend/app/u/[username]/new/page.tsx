"use client";

import "./page.css";

import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { useParams, useRouter } from "next/navigation";

import { NavigationView } from "@/components/navigation";
import { useLoggedUser } from "@/hooks/useLoggedUser";
import { type PostRes } from "@/lib/api/types";

import { useOwnerOnly } from "../_hooks/useOwnerOnly";
import { DatesStep } from "./_components/DatesStep";
import { DetailsStep } from "./_components/DetailsStep";
import { NewPostSkeleton } from "./_components/NewPostSkeleton";
import { PreviewStep } from "./_components/PreviewStep";
import { RequireStep } from "./_components/RequireStep";
import { usePostDraft } from "./_hooks/usePostDraft";
import { datesError, detailsError } from "./_utils/draft";

/**
 * Where a new post is seen: its concert if it's a single date, the artist's profile otherwise.
 */
function placeOf(post: PostRes, username: string) {
    return post.dates.length === 1 ? `/concert/${post.dates[0]}?postId=${post.id}` : `/u/${username}`;
}

// ---- Page ----

/**
 * New post of the logged in artist, `/u/:username/new`. A `NavigationView` with a page for each
 * step, kept in the URL: details (the root), `?page=dates` and `?page=dates/preview`.
 *
 * Only for artists, on their own username: anybody else is sent where they belong.
 */
export default function Page() {

    const { username } = useParams<{ username: string }>();
    const router = useRouter();
    const me = useLoggedUser();
    const draft = usePostDraft();
    const allowed = useOwnerOnly(username, "new", { artistOnly: true });

    /** Posts it, then opens its concert, or the profile for a tour. */
    async function publish() {
        const post = await draft.publish();
        if (post) router.push(placeOf(post, username));
    }

    if (!me || !allowed) return <div id="new-post-page">
        <NewPostSkeleton />
    </div>;

    return (
        <div id="new-post-page">
            <NavigationView root="details" exitHref={`/u/${username}`} exitIcon={Cancel01Icon} pages={{
                details: {
                    title: "New Post",
                    content: <DetailsStep me={me.username} details={draft.details} themeColor={draft.themeColor} onChange={(changes) => draft.setDetails((current) => ({ ...current, ...changes }))} />,
                },
                dates: {
                    title: "New Post",
                    content: <RequireStep ready={!detailsError(draft.details)}>
                        <DatesStep dates={draft.dates} setDates={draft.setDates} />
                    </RequireStep>,
                },
                preview: {
                    title: "New Post",
                    content: <RequireStep ready={!detailsError(draft.details) && !datesError(draft.dates)}>
                        <PreviewStep
                            me={me}
                            details={draft.details}
                            dates={draft.dates}
                            themeColor={draft.themeColor}
                            commentsEnabled={draft.commentsEnabled}
                            onCommentsChange={draft.setCommentsEnabled}
                            onPublish={publish}
                            publishing={draft.publishing}
                            error={draft.error}
                        />
                    </RequireStep>,
                },
            }} />
        </div>
    );
}
