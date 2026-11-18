import "./concertMap.css";

import { Typography } from "@/components/typography";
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
     * Address of the venue, shown above the map. Empty for none.
     */
    venueAddress: string;

    /**
     * Coordinates of the venue. Custom venues have none, and show no map.
     */
    location: LocationRes;
}

/**
 * Address of the venue of a concert, and Google Maps around it.
 *
 * @example
 * {concert.location && <ConcertMap venueName={concert.venueName} venueAddress={concert.venueAddress} location={concert.location} />}
 */
export function ConcertMap({ venueName, venueAddress, location }: ConcertMapProps) {

    const query = `${location.lat},${location.lng}`;

    return (
        <div className="concert-map">
            {venueAddress && <Typography variant="caption">{venueAddress}</Typography>}
            <div className="concert-map-frame">
                <iframe
                    title={`Map of ${venueName}`}
                    src={`https://maps.google.com/maps?q=${query}&t=&z=15&ie=UTF8&iwloc=&output=embed`}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    allowFullScreen
                />
            </div>
        </div>
    );
}
