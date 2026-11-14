"use client";

import "./nextDates.css";

import Link from "next/link";

import { Button } from "@/components/buttons";
import { Skeleton } from "@/components/skeleton";
import { Typography } from "@/components/typography";
import { type DateRes } from "@/lib/api/types";
import { Format } from "@/lib/format";

/** Dates that stand in for the list while it loads, as many as `useUpcomingDates` gives. */
const DATES_SKELETONS = 3;

/**
 * Props for the `NextDates` and `CloseToYou` components.
 */
export interface NextDatesProps {

    /**
     * Upcoming dates, soonest first, from `useUpcomingDates`. `undefined` while loading.
     */
    dates: DateRes[] | undefined;
}

/**
 * List of the upcoming dates of an artist, each leading to its concert.
 *
 * @example
 * <NextDates dates={dates} />
 */
export function NextDates({ dates }: NextDatesProps) {

    return (
        <section className="artist-section next-dates" aria-labelledby="next-dates-heading" aria-busy={dates === undefined || undefined}>
            <Typography variant="title" id="next-dates-heading">Next Dates</Typography>
            {dates === undefined
                ? Array.from({ length: DATES_SKELETONS }, (_, i) => <div className="next-dates-item" key={i}>
                    <div>
                        <Skeleton text="subtitle" width="7rem" />
                        <Skeleton text="caption" width="10rem" />
                    </div>
                    <Skeleton button="small" width="6.5rem" />
                </div>)
                : dates.length === 0
                    ? <Typography variant="caption">No upcoming dates.</Typography>
                    : dates.map((date) => <div className="next-dates-item" key={date.id}>
                        <Link href={`/concert/${date.id}?postId=${date.post}`}>
                            <Typography variant="subtitle">{Format.day(date.startTime)}</Typography>
                            <Typography variant="caption">{date.venue.name}</Typography>
                        </Link>
                        {date.ticketsUrl && <Button label="Buy Tickets" href={date.ticketsUrl} target="_blank" size="small" />}
                    </div>)}
        </section>
    );
}
