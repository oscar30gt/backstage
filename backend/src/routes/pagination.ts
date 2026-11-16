// Helpers for the routes that list something one page at a time. Not a route: it only reads the query and builds pages.
// The cursor of a page (nextCursor, after) is the sort key of its last row: the username for users and artists,
// the id for posts and dates.

import type { Request } from "express";
import { BAD_REQUEST_400, HttpError } from "../middleware/errors.ts";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/**
 * Reads the given query parameters, each sent at most once. Missing ones are undefined.
 * @throws HttpError 400 if one is repeated
 */
export function readQuery<K extends string>(query: Request["query"], ...names: K[]): Partial<Record<K, string>> {
    const values: Partial<Record<K, string>> = {};
    for (const name of names) {
        const value = query[name];
        if (value === undefined) continue;
        if (typeof value !== "string") throw new HttpError(BAD_REQUEST_400, `${name} can be sent only once`);
        values[name] = value;
    }
    return values;
}

/**
 * The page size asked with the limit parameter: 20 without it, and clamped between 1 and 100.
 * @throws HttpError 400 if it is not an integer
 */
export function parseLimit(limit: string | undefined): number {
    const size = limit === undefined ? DEFAULT_LIMIT : Math.min(Number(limit));
    if (!Number.isInteger(size)) throw new HttpError(BAD_REQUEST_400, "limit must be an integer");
    return Math.min(Math.max(size, 1), MAX_LIMIT);
}

/**
 * A true or false parameter.
 * @param name the name of the parameter, for the error
 * @returns true, false, or undefined if missing
 * @throws HttpError 400 if it is neither true nor false
 */
export function parseBoolean(value: string | undefined, name: string): boolean | undefined {
    if (value === undefined) return undefined;
    if (value !== "true" && value !== "false") throw new HttpError(BAD_REQUEST_400, `${name} must be true or false`);
    return value === "true";
}

/**
 * The banned parameter: true, false, or undefined if missing.
 * @throws HttpError 400 if it is neither true nor false
 */
export const parseBanned = (banned: string | undefined): boolean | undefined => parseBoolean(banned, "banned");

/**
 * The includeTimestamps parameter of the lists of relations (follows, likes): whether each record also says
 * when the relation started. False if missing.
 * @throws HttpError 400 if it is neither true nor false
 */
export const parseIncludeTimestamps = (value: string | undefined): boolean => parseBoolean(value, "includeTimestamps") ?? false;

/**
 * A day parameter, as YYYY-MM-DD.
 * @param name the name of the parameter whose value is the day, for the error
 * @returns the day, or null if missing
 * @throws HttpError 400 if it is not a day of the calendar (e.g. not February 30)
 */
export function parseDay(value: string | undefined, name: string): string | null {
    if (value === undefined) return null;
    const date = new Date(`${value}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(date.getTime()) || !date.toISOString().startsWith(value)) {
        throw new HttpError(BAD_REQUEST_400, `${name} must be a date (YYYY-MM-DD)`);
    }
    return value;
}

/**
 * An id, from the path or the after parameter: a positive integer.
 * @returns the id, or null if it is not one
 */
export function parseId(value: string): number | null {
    const id = Number(value);
    return /^\d+$/.test(value) && Number.isSafeInteger(id) && id > 0 ? id : null;
}

/**
 * The after parameter of the lists whose cursor is an id.
 * @returns the id, or null if missing
 * @throws HttpError 400 if it is not a positive integer
 */
export function parseAfterId(after: string | undefined): number | null {
    if (after === undefined) return null;
    const id = parseId(after.trim());
    if (id === null) throw new HttpError(BAD_REQUEST_400, "after must be a positive integer");
    return id;
}

/**
 * Builds a page from the rows read with one more than its size, which tells whether there is a next page.
 * @param cursor the field of the rows that the list is sorted by, which is the cursor
 * @returns the rows of the page, and the cursor of the next page (null on the last one)
 */
export function toPage<T, K extends keyof T>(rows: T[], pageSize: number, cursor: K): { rows: T[]; nextCursor: T[K] | null } {
    if (rows.length <= pageSize) return { rows, nextCursor: null };
    const page = rows.slice(0, pageSize);
    return { rows: page, nextCursor: page[page.length - 1][cursor] };
}
