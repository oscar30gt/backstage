'use client';

import { Button } from "../../../../../components/buttons/button";
import { FormError } from "../../../../../components/forms/formError";
import { Toggle } from "../../../../../components/forms/toggle";
import { BottomActions } from "../../../../../components/layout/bottomActions";
import { TicketPost } from "../../../../../components/post/ticketPost";
import type { UserRes } from "../../../../../lib/api/types";
import { formatDate } from "../../dates";
import { datesOf, PostDates, PostDetails } from "../draft";

interface PreviewStepProps {
    /** The artist posting it. */
    me: UserRes;
    details: PostDetails;
    dates: PostDates;
    themeColor: string;
    commentsEnabled: boolean;
    onCommentsChange: (enabled: boolean) => void;

    /** Called by the Post button. */
    onPublish: () => void;
    publishing: boolean;

    /** Why publishing failed, empty if it didn't. */
    error: string;
}

/** Last step of a new post: the ticket as it will look, whether it takes comments, and posting it. */
export function PreviewStep({ me, details, dates, themeColor, commentsEnabled, onCommentsChange, onPublish, publishing, error }: PreviewStepProps) {
    const posted = datesOf(dates);

    return <div className="new-post-step">
        <TicketPost
            id={0}
            title={details.title}
            owner={me.username}
            artistName={me.name}
            bannerPic={details.imageUrl}
            themeColor={themeColor}
            genre={details.genre ?? undefined}
            ageRating={details.ageRating === null ? undefined : Number(details.ageRating)}
            commentsEnabled={commentsEnabled}
            datesCount={posted.length}
            singleDateLabel={posted.length === 1 ? formatDate(`${posted[0].date}T00:00`) : undefined}
            commentsCount={0}
            likesCount={0}
            sharesCount={0}
            interactive={false}
        />
        <Toggle checked={commentsEnabled} onChange={onCommentsChange}>Allow Comments</Toggle>
        <FormError message={error} />
        <BottomActions>
            <Button label={publishing ? "Posting..." : "Post"} disabled={publishing} fill onClick={onPublish} />
        </BottomActions>
    </div>;
}
