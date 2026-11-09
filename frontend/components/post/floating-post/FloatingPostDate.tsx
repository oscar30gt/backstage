import Link from "next/link";

import { Button } from "@/components/buttons";
import { Skeleton } from "@/components/skeleton";
import { Typography } from "@/components/typography";
import { type DateRes } from "@/lib/api/types";
import { Format } from "@/lib/format";

/**
 * Props for the `FloatingPostDate` component.
 */
export interface FloatingPostDateProps {

    /**
     * The date shown.
     */
    date: DateRes;

    /**
     * Name of its venue, `undefined` while it isn't known.
     */
    venue: string | undefined;
}

/**
 * A date under a `FloatingPost`: its day and venue, leading to its concert, and where to buy
 * tickets if there's anywhere. Past ones are dimmed. Styled in floatingPost.css.
 *
 * @example
 * <FloatingPostDate date={date} venue={venues[date.venue]} />
 */
export function FloatingPostDate({ date, venue }: FloatingPostDateProps) {

    const past = new Date(date.startTime).getTime() < Date.now();

    return (
        <div className="floating-post-date" data-past={past || undefined}>
            <Link href={`/concert/${date.id}?postId=${date.post}`}>
                <Typography variant="subtitle" bold>{Format.day(date.startTime)}</Typography>
                <Typography variant="body">{date.venue === null ? "Venue to be announced" : venue ?? ""}</Typography>
            </Link>
            {date.ticketsUrl && <Button label="Buy Tickets" href={date.ticketsUrl} target="_blank" size="small" />}
        </div>
    );
}

/**
 * Placeholder of a `FloatingPostDate` while they load: its day, venue and button.
 *
 * @example
 * {dates === undefined && <FloatingPostDateSkeleton />}
 */
export function FloatingPostDateSkeleton() {

    return (
        <div className="floating-post-date">
            <div>
                <Skeleton text="subtitle" width="5.5rem" />
                <Skeleton text="body" width="8rem" />
            </div>
            <Skeleton button="small" width="6.5rem" />
        </div>
    );
}
