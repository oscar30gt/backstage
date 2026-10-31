import type { Database } from "../lib/database.ts";
import { PgVenueDAO } from "./impl/postgres/venues.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * A geographic point, in degrees.
 */
export interface Coordinates {

    /** Latitude, between -90 and 90 */
    latitude: number;

    /** Longitude, between -180 and 180 */
    longitude: number;
}

/**
 * Value Object (VO) interface for rows in the "venues" table.
 *
 * Places where concerts take place. Ids are not generated: they come from the external API
 * the venue is taken from.
 *
 * | Column      | Type                   | Constraints |
 * | ----------- | ---------------------- | ----------- |
 * | id          | int8                   | Primary     |
 * | name        | text                   |             |
 * | coordinates | geography(Point, 4326) |             |
 */
export type VenueVO = {

    /** Venue ID, given by the external API the venue is taken from (PK) */
    id: number;

    /** Venue name */
    name: string;

    /** Location of the venue */
    coordinates: Coordinates;
}


/** The venues a search matches, on every page */
export type VenueFilter = {

    /** Only the venues at most `maxDistance` meters away from `center`. Null to list every venue */
    near: { center: Coordinates; maxDistance: number } | null;
}

/** A search of venues, one page at a time */
export type VenueSearch = VenueFilter & {

    /** Maximum number of venues in the page */
    limit: number;

    /** Id of the venue after which the page starts, or null for the first page */
    after: number | null;
}


// ------- Data Access Object (DAO) ----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "venues" table.
 * Lists are sorted by name (then id, as names may repeat).
 */
export interface VenueDAO {

    // ---- Reads ----

    /** Finds a venue given its id, or null if there is none */
    findById(db: Database, id: number): Promise<VenueVO | null>;

    /**
     * Lists the venues that match the search, one page at a time.
     * A page after a venue that no longer exists is empty.
     * @returns the list of venues
     */
    search(db: Database, search: VenueSearch): Promise<VenueVO[]>;

    /**
     * Counts the venues that match the filter, on every page.
     * @returns the number of venues
     */
    count(db: Database, filter: VenueFilter): Promise<number>;

    // ---- Writes ----

    /**
     * Inserts a new venue.
     * @throws DuplicateError if a venue with that id exists
     */
    insert(db: Database, vo: VenueVO): Promise<void>;

    /**
     * Deletes a venue. Its concerts are kept, without venue.
     * @returns whether there was such venue
     */
    delete(db: Database, id: number): Promise<boolean>;
}

/**
 * The DAO for the "venues" table: the instance to import and use.
 * Backed by PostgreSQL (see `PgVenueDAO`).
 */
export const VenueDAO: VenueDAO = new PgVenueDAO();
