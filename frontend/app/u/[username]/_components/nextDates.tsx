"use client";

import Link from "next/link";
import { Button } from "../../../../components/buttons/button";
import { Skeleton } from "../../../../components/skeleton/skeleton";
import { Typography } from "../../../../components/typography/typography";
import type { DateRes, VenueRes } from "../../../../lib/api/types";
import { Format } from "../../../../lib/format";
import { concertHref } from "../../../../lib/routes";
import { venueName } from "../_utils/dates";
import "./nextDates.css";

/** Dates that stand in for the list while it loads, as many as `useUpcomingDates` gives. */
const DATES_SKELETONS = 3;

/**
 * Props of `NextDates` and `CloseToYou`.
 */
export interface NextDatesProps {

    /**
     * Upcoming dates, soonest first, from `useUpcomingDates`. `undefined` while loading.
     */
    dates: DateRes[] | undefined;

    /**
     * Venues of the dates by id.
     */
    venues: Record<number, VenueRes>;

    /**
     * City of the artist, shown while a venue isn't known.
     */
    city?: string | null;
}

/**
 * List of the upcoming dates of an artist, each leading to its concert.
 *
 * @example
 * <NextDates dates={dates} venues={venues} city={artist.city} />
 */
export function NextDates({ dates, venues, city }: NextDatesProps) {

    return <section className="artist-section next-dates" aria-labelledby="next-dates-heading" aria-busy={dates === undefined || undefined}>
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
                    <Link href={concertHref(date.id, date.post)}>
                        <Typography variant="subtitle">{Format.day(date.startTime)}</Typography>
                        <Typography variant="caption">{venueName(date, venues, city)}</Typography>
                    </Link>
                    {date.ticketsUrl && <Button label="Buy Tickets" href={date.ticketsUrl} target="_blank" size="small" />}
                </div>)}
    </section>;
}
