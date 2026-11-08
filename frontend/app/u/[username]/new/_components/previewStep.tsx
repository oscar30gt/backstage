"use client";

import { Button } from "../../../../../components/buttons/button";
import { FormError } from "../../../../../components/forms/formError";
import { Toggle } from "../../../../../components/forms/toggle";
import { BottomActions } from "../../../../../components/layout/bottomActions";
import { Post } from "../../../../../components/post/post";
import type { UserRes } from "../../../../../lib/api/types";
import { datesOf, PostDates, PostDetails } from "../_utils/draft";

/**
 * Props of `PreviewStep`.
 */
export interface PreviewStepProps {

    /**
     * The artist posting it.
     */
    me: UserRes;

    /**
     * Details of the draft.
     */
    details: PostDetails;

    /**
     * Dates of the draft, for the ticket's count.
     */
    dates: PostDates;

    /**
     * Color read from the picture, for the ticket.
     */
    themeColor: string;

    /**
     * Whether the post will take comments.
     */
    commentsEnabled: boolean;

    /**
     * Called by the comments toggle.
     */
    onCommentsChange: (enabled: boolean) => void;

    /**
     * Called by the Post button.
     */
    onPublish: () => void;

    /**
     * Whether it's being posted, which disables the button.
     */
    publishing: boolean;

    /**
     * Why publishing failed, empty if it didn't.
     */
    error: string;
}

/**
 * Last step of a new post: the ticket as it will look, whether it takes comments, and posting it.
 */
export function PreviewStep({ me, details, dates, themeColor, commentsEnabled, onCommentsChange, onPublish, publishing, error }: PreviewStepProps) {

    return <div className="new-post-step">
        <Post
            postId={0}
            imageUrl={details.imageUrl}
            theme={themeColor}
            title={details.title}
            author={me.name}
            datesCount={datesOf(dates).length}
            commentsEnabled={commentsEnabled}
            commentsCount={0}
            liked={false}
            likesCount={0}
            sharesCount={0}
        />
        <Toggle checked={commentsEnabled} onChange={onCommentsChange}>Allow Comments</Toggle>
        <FormError message={error} />
        <BottomActions>
            <Button label={publishing ? "Posting..." : "Post"} disabled={publishing} fill onClick={onPublish} />
        </BottomActions>
    </div>;
}
