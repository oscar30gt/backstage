// Helpers for the routes that show or take locations. Not a route: it only converts and validates points.
// A point is shown and taken as { lat, lng } in bodies, and as lat,lng in queries.

import { BAD_REQUEST_400, HttpError } from "../middleware/errors.ts";
import type { Coordinates } from "../persistence/tables/concerts.ts";


// -------- Responses --------------------------------------------------------------------


/**
 * A point as the API shows and takes it, in degrees.
 */
export type LocationRes = {
    lat: number;
    lng: number;
};

/**
 * Converts Coordinates to what the API shows of a point.
 */
export function toLocationRes({ latitude, longitude }: Coordinates): LocationRes {
    return { lat: latitude, lng: longitude };
}


// -------- Validation -------------------------------------------------------------------


/**
 * Whether the latitude and the longitude are numbers in range.
 */
const isLocation = (lat: unknown, lng: unknown): boolean =>
    typeof lat === "number" && typeof lng === "number" && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

/**
 * Reads a location sent in a body, as `{ "lat": number, "lng": number }`.
 * @param field name of the field in the error message
 * @throws HttpError 400 if it is not one
 */
export function readLocation(value: unknown, field = "location"): Coordinates {
    const { lat, lng } = (typeof value === "object" && value !== null ? value : {}) as { lat?: unknown; lng?: unknown };
    if (!isLocation(lat, lng)) throw new HttpError(BAD_REQUEST_400, `${field} must be { lat, lng }, with lat from -90 to 90 and lng from -180 to 180`);
    return { latitude: lat as number, longitude: lng as number };
}

/**
 * Reads the location and max_distance query parameters, which go together.
 * @returns the center and the distance in meters, or null if both are missing
 * @throws HttpError 400 if only one is sent, or one is not valid
 */
export function parseNear(location: string | undefined, maxDistance: string | undefined): { center: Coordinates; maxDistance: number } | null {
    if (location === undefined && maxDistance === undefined) return null;
    if (location === undefined || maxDistance === undefined) throw new HttpError(BAD_REQUEST_400, "location and max_distance must be sent together");

    const parts = location.split(",");
    const [lat, lng] = parts.map(part => part.trim() === "" ? NaN : Number(part));
    if (parts.length !== 2 || !isLocation(lat, lng)) throw new HttpError(BAD_REQUEST_400, "location must be lat,lng, with lat from -90 to 90 and lng from -180 to 180");

    const distance = maxDistance.trim() === "" ? NaN : Number(maxDistance);
    if (!(distance >= 0) || !Number.isFinite(distance)) throw new HttpError(BAD_REQUEST_400, "max_distance must be a non-negative number of meters");

    return { center: { latitude: lat, longitude: lng }, maxDistance: distance };
}
