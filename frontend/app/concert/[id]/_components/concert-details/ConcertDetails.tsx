import "./concertDetails.css";

import {
    ArrowRight01Icon,
    Calendar03Icon,
    Clock01Icon,
    GuitarIcon,
    Location01Icon,
    Mic01Icon,
    Tag01Icon,
} from "@hugeicons/core-free-icons";
import Link from "next/link";

import { Icon, type IconShape } from "@/components/icon";
import { Typography } from "@/components/typography";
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
 * Google Maps search of the venue: its coordinates when known, its name and address otherwise.
 */
function mapsUrl({ venueName, venueAddress, location }: Concert) {

    const query = location ? `${location.lat},${location.lng}` : `${venueName}, ${venueAddress}`;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/**
 * A fact of the card: its icon and text, and where it leads, if anywhere.
 */
interface Detail {

    /**
     * Icon before the text.
     */
    icon: IconShape;

    /**
     * The fact, e.g. `"June 8, 2016"`.
     */
    text: string;

    /**
     * Page it opens: a path of the app, or an outside link (opened in a new tab).
     */
    href?: string;

    /**
     * What the link does, for assistive tech, e.g. `"View Kanye West's profile"`.
     */
    action?: string;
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
 * Card with the facts of a concert in two columns: artist, genre and prices on the left, date,
 * times and venue on the right. The artist opens their profile, and the venue Google Maps.
 *
 * @example
 * <ConcertDetails concert={concert} />
 */
export function ConcertDetails({ concert }: ConcertDetailsProps) {

    // Filled by rows, so each column reads down
    const details: Detail[] = [
        { icon: Mic01Icon, text: concert.artistName, href: `/u/${concert.artistUsername}`, action: `View ${concert.artistName}'s profile` },
        { icon: Calendar03Icon, text: Format.fullDate(concert.startTime) },
        { icon: GuitarIcon, text: concert.genre },
        { icon: Clock01Icon, text: timeLabel(concert.startTime, concert.endTime) },
        { icon: Tag01Icon, text: priceLabel(concert.minPrice, concert.maxPrice) },
        { icon: Location01Icon, text: concert.venueName, href: mapsUrl(concert), action: `Open ${concert.venueName} in Google Maps` },
    ];

    return (
        <section className="concert-details" aria-label="Concert details">
            {details.map(({ icon, text, href, action }) => {

                const content = <>
                    <Icon icon={icon} size="s" />
                    <Typography variant="label" className="concert-details-text">{text}</Typography>
                    {href && <Icon icon={ArrowRight01Icon} size="s" />}
                </>;

                if (!href) return <div className="concert-details-item" key={text}>{content}</div>;
                if (href.startsWith("/")) return <Link className="concert-details-item" href={href} aria-label={action} key={text}>{content}</Link>;
                return <a className="concert-details-item" href={href} target="_blank" rel="noopener noreferrer" aria-label={action} key={text}>{content}</a>;
            })}
        </section>
    );
}
