"use client";

import { useParams, useRouter } from "next/navigation";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { PageStatus } from "../../../../components/layout/pageStatus";
import { NavigationView } from "../../../../components/navigation/navigationView";
import { useProfile } from "../../../../hooks/useProfile";
import { API } from "../../../../lib/api/endpoints";
import type { PostRes } from "../../../../lib/api/types";
import { concertHref } from "../../../../lib/routes";
import { useOwnerOnly } from "../_hooks/useOwnerOnly";
import { DatesStep } from "./_components/datesStep";
import { DetailsStep } from "./_components/detailsStep";
import { PreviewStep } from "./_components/previewStep";
import { RequireStep } from "./_components/requireStep";
import { usePostDraft } from "./_hooks/usePostDraft";
import { datesError, detailsError } from "./_utils/draft";
import "./page.css";

/**
 * Where a new post is seen: its concert if it's a single date, the artist's profile otherwise.
 */
async function placeOf(post: PostRes, username: string) {

    if (post.dates === 1) {
        try {
            const { dates } = await API.listPostDates(post.id, { limit: 1 });
            if (dates[0]) return concertHref(dates[0].id, post.id);
        } catch {
            // The profile shows it too
        }
    }
    return `/u/${username}`;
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
    const [me] = useProfile();
    const draft = usePostDraft();
    const allowed = useOwnerOnly(me, username, "new", { artistOnly: true });

    /** Posts it, then opens its concert, or the profile for a tour. */
    async function publish() {
        const post = await draft.publish();
        if (post) router.push(await placeOf(post, username));
    }

    if (!me || !allowed) return <div id="new-post-page">
        <PageStatus message="Loading..." />
    </div>;

    return <div id="new-post-page">
        <NavigationView root="details" exitHref={`/u/${username}`} exitIcon={Cancel01Icon} pages={{
            details: {
                title: "New Post",
                content: <DetailsStep details={draft.details} themeColor={draft.themeColor} onChange={(changes) => draft.setDetails((current) => ({ ...current, ...changes }))} />,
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
    </div>;
}
