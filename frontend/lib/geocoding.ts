import { type Coordinates } from "./api/types";

/** Search endpoint of Photon, the OpenStreetMap geocoder. */
export const PHOTON_URL = "https://photon.komoot.io/api/";

/**
 * A place found by `findPlace`, or where the device is.
 */
export interface GeoPoint {

    /**
     * What it's called, e.g. `"Madrid, Spain"`.
     */
    label: string;

    /**
     * Latitude.
     */
    lat: number;

    /**
     * Longitude.
     */
    lng: number;
}

/**
 * What Photon answers, only the fields used.
 */
interface PhotonResponse {

    /**
     * Places found, each with its OpenStreetMap data and `[lng, lat]` coordinates.
     */
    features: {
        properties: { name?: string; street?: string; postcode?: string; city?: string; county?: string; state?: string; country?: string };
        geometry: { coordinates: [number, number] };
    }[];
}

/** Places found before, by the text searched, so typing it again doesn't ask Photon twice. */
const found = new Map<string, Promise<GeoPoint | null>>();

/**
 * The place a text most likely is: a city, a street, a postal code... e.g. `"madrid"` or `"50009"`.
 * Each text is looked up once.
 *
 * @param signal cancels the search, e.g. when a newer one starts.
 * @returns the place, `null` if the text isn't one.
 * @throws {Error} if Photon can't be reached. An `AbortError` if `signal` cancels it.
 */
export function findPlace(query: string, signal?: AbortSignal): Promise<GeoPoint | null> {
    const key = query.trim().toLowerCase();
    const cached = found.get(key);
    if (cached) return cached;

    const params = new URLSearchParams({ q: key, limit: "1", lang: "en" });
    const loading = fetch(`${PHOTON_URL}?${params}`, { signal })
        .then(async (response) => {
            if (!response.ok) throw new Error("Couldn't look up the place.");
            const { features: [place] } = await response.json() as PhotonResponse;
            if (!place) return null;
            const { name, street, postcode, city, county, state, country } = place.properties;
            const label = [name ?? street ?? postcode, city ?? county ?? state, country]
                .filter((part, index, parts) => part && parts.indexOf(part) === index)
                .join(", ");
            return { label: label || key, lat: place.geometry.coordinates[1], lng: place.geometry.coordinates[0] };
        });
    found.set(key, loading);
    // A failure isn't kept, so the next try asks again
    loading.catch(() => found.delete(key));
    return loading;
}

/**
 * Where the device is, asked to the browser (which asks the user the first time).
 *
 * @throws {Error} if it's not allowed or can't be known.
 */
export function currentPosition(): Promise<GeoPoint> {
    return new Promise((resolve, reject) => {
        if (!("geolocation" in navigator)) return reject(new Error("This device can't tell where it is."));
        navigator.geolocation.getCurrentPosition(
            ({ coords }) => resolve({ label: "Current location", lat: coords.latitude, lng: coords.longitude }),
            () => reject(new Error("Couldn't get your location.")),
            { maximumAge: 300_000, timeout: 10_000 },
        );
    });
}

/**
 * A point as the API takes it, e.g. `"40.4168,-3.7038"`.
 */
export function toCoordinates({ lat, lng }: { lat: number; lng: number }): Coordinates {
    return `${Number(lat.toFixed(5))},${Number(lng.toFixed(5))}`;
}
