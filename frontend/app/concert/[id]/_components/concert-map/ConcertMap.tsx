import "./concertMap.css";

import { type LocationRes } from "@/lib/api/types";

/**
 * Props for the `ConcertMap` component.
 */
export interface ConcertMapProps {

    /**
     * Name of the venue.
     */
    venueName: string;

    /**
     * Coordinates of the venue. Custom venues have none, and show no map.
     */
    location: LocationRes;
}

/**
 * Google Maps around the venue of a concert.
 *
 * @example
 * {concert.location && <ConcertMap venueName={concert.venueName} location={concert.location} />}
 */
export function ConcertMap({ venueName, location }: ConcertMapProps) {

    const query = `${location.lat},${location.lng}`;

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
