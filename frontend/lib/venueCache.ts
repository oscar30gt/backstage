import { API, ApiError } from "./api/endpoints";
import { type VenueRes } from "./api/types";

/**
 * Venues, each loaded once and shared by every page, so a list showing the same venue many
 * times (e.g. the dates found near a place) asks for it only once. Static only.
 *
 * Browser only.
 */
export class VenueCache {

    /** Each venue asked for, as it loads: `null` when there's no such venue. */
    private static venues = new Map<number, Promise<VenueRes | null>>();

    private constructor() { }

    /**
     * A venue, loaded the first time it's asked for. A failure other than a missing venue isn't
     * kept, so the next call tries again.
     * @returns the venue, or `null` if there's no such venue or it couldn't be loaded.
     */
    static load(id: number): Promise<VenueRes | null> {
        const cached = VenueCache.venues.get(id);
        if (cached) return cached;

        const loading = API.getVenue(id)
            .then((data) => data.venue)
            .catch((e) => {
                if (e instanceof ApiError && e.status === 404) return null;
                console.warn(`Couldn't load the venue ${id}:`, e);
                VenueCache.venues.delete(id);
                return null;
            });
        VenueCache.venues.set(id, loading);
        return loading;
    }
}
