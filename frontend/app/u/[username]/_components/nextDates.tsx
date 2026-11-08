"use client";

import Link from "next/link";
import { Button } from "../../../../components/buttons/button";
import { Typography } from "../../../../components/typography/typography";
import type { DateRes, VenueRes } from "../../../../lib/api/types";
import { Format } from "../../../../lib/format";
import { concertHref } from "../../../../lib/routes";
import { venueName } from "../_utils/dates";
import "./nextDates.css";

/**
 * Props of `NextDates` and `CloseToYou`.
 */
export interface NextDatesProps {

    /**
     * Upcoming dates, soonest first, from `useUpcomingDates`.
     */
    dates: DateRes[];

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

    return <section className="artist-section next-dates" aria-labelledby="next-dates-heading">
        <Typography variant="title" id="next-dates-heading">Next Dates</Typography>
        {dates.length === 0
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
