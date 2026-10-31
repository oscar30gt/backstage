// Helpers shared by the routes under /api/venues. Not a route: it only converts, validates and finds venues.

import type { Database } from "../../lib/database.ts";
import { BAD_REQUEST_400, HttpError, NOT_FOUND_404 } from "../../middleware/errors.ts";
import { VenueDAO, type Coordinates, type VenueVO } from "../../tables/venues.ts";
import { parseId } from "../pagination.ts";


// -------- Responses ------------------------------------------------------------------


/**
 * A point as the API shows and takes it, in degrees.
 */
export type LocationRes = {
    lat: number;
    lng: number;
};

/**
 * What the API shows of a venue.
 */
export type VenueRes = {
    id: number;
    name: string;
    location: LocationRes;
};

/**
 * Converts a VenueVO to what the API shows of a venue.
 */
export function toVenueRes({ id, name, coordinates }: VenueVO): VenueRes {
    return { id, name, location: { lat: coordinates.latitude, lng: coordinates.longitude } };
}

// -------- Validation -----------------------------------------------------------------

/**
 * Whether the latitude and the longitude are numbers in range.
 */
const isLocation = (lat: unknown, lng: unknown): boolean =>
    typeof lat === "number" && typeof lng === "number" && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

/**
 * Reads a location sent in a body, as `{ "lat": number, "lng": number }`.
 * @throws HttpError 400 if it is not one
 */
export function readLocation(value: unknown): Coordinates {
    const { lat, lng } = (typeof value === "object" && value !== null ? value : {}) as { lat?: unknown; lng?: unknown };
    if (!isLocation(lat, lng)) throw new HttpError(BAD_REQUEST_400, "location must be { lat, lng }, with lat from -90 to 90 and lng from -180 to 180");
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

// -------- Venues of the request ------------------------------------------------------

/**
 * The venue in the path. Used by the routes under /api/venues/:id.
 * @throws HttpError 404 if there is no such venue, or the id is not a positive integer
 */
export async function findVenue(db: Database, id: string): Promise<VenueVO> {
    const venueId = parseId(id);
    const venue = venueId === null ? null : await VenueDAO.findById(db, venueId);
    if (!venue) throw new HttpError(NOT_FOUND_404, "Venue not found");
    return venue;
}
