import "./concertDetails.css";

import {
    Calendar03Icon,
    Clock01Icon,
    GuitarIcon,
    Location01Icon,
    Mic01Icon,
    Tag01Icon,
} from "@hugeicons/core-free-icons";

import { Icon, type IconShape } from "@/components/icon";
import { Format } from "@/lib/format";

import { type Concert } from "../../_hooks/useConcert";

/**
 * Prices of the tickets, e.g. `"45$ - 140$"`.
 */
function priceLabel(min: number | null, max: number | null) {

    if (min !== null && max !== null) return `${min}$ - ${max}$`;
    if (min !== null) return `From ${min}$`;
    if (max !== null) return `Up to ${max}$`;
    return "Free / TBA";
}

/**
 * Times of the concert, e.g. `"8:00 PM - 10:00 PM"`.
 */
function timeLabel(start: string, end: string | null) {

    const startTime = Format.time(start);
    if (end) return `${startTime} - ${Format.time(end)}`;
    return startTime || "TBA";
}

/**
 * Props for the `ConcertDetails` component.
 */
export interface ConcertDetailsProps {

    /**
     * The concert shown.
     */
    concert: Concert;
}

/**
 * Card with the facts of a concert: artist, date, genre, times, prices and venue.
 *
 * @example
 * <ConcertDetails concert={concert} />
 */
export function ConcertDetails({ concert }: ConcertDetailsProps) {

    const details: [IconShape, string][] = [
        [Mic01Icon, concert.artistName],
        [Calendar03Icon, Format.fullDate(concert.startTime)],
        [GuitarIcon, concert.genre],
        [Clock01Icon, timeLabel(concert.startTime, concert.endTime)],
        [Tag01Icon, priceLabel(concert.minPrice, concert.maxPrice)],
        [Location01Icon, concert.venueName],
    ];

    return (
        <section className="concert-details" aria-label="Concert details">
            {details.map(([icon, text]) => <div className="concert-details-item" key={text}>
                <Icon icon={icon} />
                <span>{text}</span>
            </div>)}
        </section>
    );
}
