import "./concertMap.css";

import { type Concert } from "../../_hooks/useConcert";

/**
 * Props for the `ConcertMap` component.
 */
export interface ConcertMapProps {

    /**
     * Name of the venue.
     */
    venueName: string;

    /**
     * Address of the venue, searched when there's no `location`.
     */
    venueAddress: string;

    /**
     * Coordinates of the venue, `null` if they aren't known.
     */
    location: Concert["location"];
}

/**
 * Google Maps around the venue of a concert.
 *
 * @example
 * <ConcertMap venueName={concert.venueName} venueAddress={concert.venueAddress} location={concert.location} />
 */
export function ConcertMap({ venueName, venueAddress, location }: ConcertMapProps) {

    const query = location ? `${location.lat},${location.lng}` : encodeURIComponent(`${venueName}, ${venueAddress}`);

    return (
        <div className="concert-map">
            <iframe
                title={`Map of ${venueName}`}
                src={`https://maps.google.com/maps?q=${query}&t=&z=15&ie=UTF8&iwloc=&output=embed`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
            />
        </div>
    );
}
