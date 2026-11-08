// Looking up venues in Photon (OpenStreetMap), and saving the picked one in the backend.

import { API, ApiError } from "./api/endpoints";
import type { VenueRes } from "./api/types";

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

/** Kinds of `amenity` places that hold concerts. */
const AMENITIES = new Set([
    "arts_centre", "bar", "biergarten", "cafe", "cinema", "club",
    "community_centre", "conference_centre", "events_venue", "fast_food",
    "music_venue", "nightclub", "pub", "restaurant", "theatre",
]);

/** Kinds of `leisure` places that hold concerts. */
const LEISURE = new Set(["stadium", "sports_centre", "track", "water_park"]);

/**
 * What Photon answers, only the fields used.
 */
interface PhotonResponse {

    /**
     * Places found, each with its OpenStreetMap data and `[lng, lat]` coordinates.
     */
    features?: {
        properties?: {
            osm_id?: number;
            osm_key?: string;
            osm_value?: string;
            name?: string;
            city?: string;
            country?: string;
        };
        geometry?: { coordinates?: [number, number] };
    }[];
}

/**
 * Places matching `query` that can hold a concert.
 */
export async function searchPlaces(query: string): Promise<Place[]> {
    const response = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=8`);
    if (!response.ok) throw new Error("Couldn't search venues.");
    const { features = [] } = await response.json() as PhotonResponse;

    return features.flatMap(({ properties: place, geometry }) => {
        const holdsConcerts = place?.osm_key === "amenity" ? AMENITIES.has(place.osm_value ?? "")
            : place?.osm_key === "leisure" && LEISURE.has(place.osm_value ?? "");
        const coordinates = geometry?.coordinates;
        if (!holdsConcerts || !place.osm_id || !place.name || !coordinates) return [];

        const where = [place.city, place.country].filter(Boolean).join(", ");
        return [{
            id: place.osm_id,
            name: place.name,
            city: place.city ?? null,
            lat: coordinates[1],
            lng: coordinates[0],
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
