'use client';

import Link from "next/link";
import { Button } from "../../../../components/buttons/button";
import { Typography } from "../../../../components/typography";
import type { DateRes, VenueRes } from "../../../../lib/api/types";
import { formatDate, venueName } from "../dates";

interface NextDatesProps {

    /** Upcoming dates, soonest first, from `useUpcomingDates`. */
    dates: DateRes[];

    /** Venues of the dates by id. */
    venues: Record<number, VenueRes>;

    /** City of the artist, shown while a venue isn't known. */
    city?: string | null;
}

/** Link to a date's concert page. */
const concertHref = (date: DateRes) => `/concert/${date.id}?postId=${date.post}`;

/**
 * The soonest date of an artist, highlighted. Nothing while there are none.
 *
 * @example
 * <CloseToYou dates={dates} venues={venues} city={artist.city} />
 */
export function CloseToYou({ dates, venues, city }: NextDatesProps) {
    const date = dates[0];
    if (!date) return null;

    return <section className="artist-close-widget">
        <Link href={concertHref(date)}>
            <Typography variant="caption">CLOSE TO YOU</Typography>
            <Typography variant="subtitle">{formatDate(date.startTime)}</Typography>
            <Typography variant="caption">{venueName(date, venues, city)}</Typography>
        </Link>
        {date.ticketsUrl && <Button label="Buy Tickets" href={date.ticketsUrl} target="_blank" size="small" />}
    </section>;
}

/**
 * List of the upcoming dates of an artist, each leading to its concert.
 *
 * @example
 * <NextDates dates={dates} venues={venues} city={artist.city} />
 */
export function NextDates({ dates, venues, city }: NextDatesProps) {
    return <section className="artist-section" aria-labelledby="next-dates-heading">
        <Typography variant="title" id="next-dates-heading">Next Dates</Typography>
        {dates.length === 0
            ? <Typography variant="caption">No upcoming dates.</Typography>
            : dates.map(date => <div className="artist-date" key={date.id}>
                <Link href={concertHref(date)}>
                    <Typography variant="subtitle">{formatDate(date.startTime)}</Typography>
                    <Typography variant="caption">{venueName(date, venues, city)}</Typography>
                </Link>
                {date.ticketsUrl && <Button label="Buy Tickets" href={date.ticketsUrl} target="_blank" size="small" />}
            </div>)}
    </section>;
}
