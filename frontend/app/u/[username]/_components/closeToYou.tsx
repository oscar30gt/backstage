"use client";

import Link from "next/link";
import { Button } from "../../../../components/buttons/button";
import { Skeleton } from "../../../../components/skeleton/skeleton";
import { Typography } from "../../../../components/typography/typography";
import { Format } from "../../../../lib/format";
import { concertHref } from "../../../../lib/routes";
import { venueName } from "../_utils/dates";
import type { NextDatesProps } from "./nextDates";
import "./closeToYou.css";

/**
 * The soonest date of an artist, highlighted. Nothing if there are none.
 *
 * @example
 * <CloseToYou dates={dates} venues={venues} city={artist.city} />
 */
export function CloseToYou({ dates, venues, city }: NextDatesProps) {

    if (dates === undefined) return <section className="close-to-you" aria-busy="true" aria-label="Loading the closest date">
        <div>
            <Skeleton text="caption" width="6rem" />
            <Skeleton text="subtitle" width="8rem" />
            <Skeleton text="caption" width="11rem" />
        </div>
        <Skeleton button="small" width="6.5rem" />
    </section>;

    const date = dates[0];
    if (!date) return null;

    return <section className="close-to-you">
        <Link href={concertHref(date.id, date.post)}>
            <Typography variant="caption" className="close-to-you-kicker">CLOSE TO YOU</Typography>
            <Typography variant="subtitle" className="close-to-you-date">{Format.day(date.startTime)}</Typography>
            <Typography variant="caption" className="close-to-you-venue">{venueName(date, venues, city)}</Typography>
        </Link>
        {date.ticketsUrl && <Button label="Buy Tickets" href={date.ticketsUrl} target="_blank" size="small" />}
    </section>;
}
