"use client";

import { Button } from "@/components/buttons";
import { FormError, Toggle } from "@/components/forms";
import { BottomActions } from "@/components/layout";
import { Post } from "@/components/post";
import { type UserRes } from "@/lib/api/types";

import { datesOf, type PostDates, type PostDetails } from "../_utils/draft";

/**
 * Props for the `PreviewStep` component.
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
 * Last step of a new post: the ticket as it will look (with the artists it mentions), whether it takes comments, and posting it.
 */
export function PreviewStep({ me, details, dates, themeColor, commentsEnabled, onCommentsChange, onPublish, publishing, error }: PreviewStepProps) {

    return (
        <div className="new-post-step">
            <Post post={{
                id: 0,
                imageUrl: details.imageUrl,
                theme: themeColor,
                title: details.title,
                artists: [me.username, ...details.mentions],
                datesCount: datesOf(dates).length,
                commentsCount: 0,
                commentsEnabled,
                liked: false,
                likesCount: 0,
                sharesCount: 0,
            }} />
            <Toggle checked={commentsEnabled} onChange={onCommentsChange}>Allow Comments</Toggle>
            <FormError message={error} />
            <BottomActions>
                <Button label={publishing ? "Posting..." : "Post"} disabled={publishing} fill onClick={onPublish} />
            </BottomActions>
        </div>
    );
}
