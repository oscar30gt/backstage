import { API, ApiError } from "./api/endpoints";
import { type VenueRes } from "./api/types";

/**
 * A place found by the search.
 */
export interface Place {

    /**
     * Its OpenStreetMap id, also the id of the venue once saved.
     */
    id: number;

    /**
     * Name of the place.
     */
    name: string;

    /**
     * City it's in, `null` when Photon doesn't know it.
     */
    city: string | null;

    /**
     * Latitude.
     */
    lat: number;

    /**
     * Longitude.
     */
    lng: number;

    /**
     * Name, city and country, e.g. `"WiZink Center, Madrid, Spain"`.
     */
    label: string;
}

/** Search endpoint of Photon. */
const PHOTON_URL = "https://photon.komoot.io/api/";

/** Most places a search gives. */
const LIMIT = 8;

/**
 * OpenStreetMap kinds of places that hold concerts. Photon only answers places of one of them,
 * so every result is a venue.
 */
const VENUE_TAGS = [
    "amenity:theatre", "amenity:nightclub", "amenity:arts_centre", "amenity:events_venue",
    "amenity:concert_hall", "amenity:music_venue",
    "leisure:stadium", "leisure:sports_centre", "leisure:sports_hall",
    "building:stadium",
];

/**
 * What Photon answers, only the fields used.
 */
interface PhotonResponse {

    /**
     * Places found, each with its OpenStreetMap data and `[lng, lat]` coordinates.
     */
    features: {
        properties: { osm_id: number; name?: string; city?: string; county?: string; country?: string };
        geometry: { coordinates: [number, number] };
    }[];
}

/**
 * Places matching `query` that can hold a concert.
 *
 * @param signal cancels the search, e.g. when a newer one starts.
 * @throws {Error} if Photon can't be reached. An `AbortError` if `signal` cancels it.
 */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
    const params = new URLSearchParams({ q: query, limit: String(LIMIT) });
    for (const tag of VENUE_TAGS) params.append("osm_tag", tag);

    const response = await fetch(`${PHOTON_URL}?${params}`, { signal });
    if (!response.ok) throw new Error("Couldn't search venues.");
    const { features } = await response.json() as PhotonResponse;

    // Places without a name are buildings or areas, not venues
    return features.flatMap(({ properties: place, geometry }) => {
        if (!place.name) return [];
        const city = place.city ?? place.county ?? null;
        const where = [city, place.country].filter(Boolean).join(", ");
        return [{
            id: place.osm_id,
            name: place.name,
            city,
            lat: geometry.coordinates[1],
            lng: geometry.coordinates[0],
            label: where ? `${place.name}, ${where}` : place.name,
        }];
    });
}

/**
 * The venue of a place: saved now, or the one already saved if someone did before.
 */
export async function saveVenue(place: Place): Promise<VenueRes> {
    try {
        const { venue } = await API.createVenue({ id: place.id, name: place.name, location: { lat: place.lat, lng: place.lng } });
        return venue;
    } catch (e) {
        if (!(e instanceof ApiError && e.status === 409)) throw e;
        const { venue } = await API.getVenue(place.id);
        return venue;
    }
}
