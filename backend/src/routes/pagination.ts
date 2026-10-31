// Helpers for the routes that list something one page at a time. Not a route: it only reads the query and builds pages.
// Lists are sorted by username, which is also the cursor (nextCursor, after).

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
    const size = limit === undefined ? DEFAULT_LIMIT : Number(limit);
    if (!Number.isInteger(size)) throw new HttpError(BAD_REQUEST_400, "limit must be an integer");
    return Math.min(Math.max(size, 1), MAX_LIMIT);
}

/**
 * The banned parameter: true, false, or undefined if missing.
 * @throws HttpError 400 if it is neither true nor false
 */
export function parseBanned(banned: string | undefined): boolean | undefined {
    if (banned === undefined) return undefined;
    if (banned !== "true" && banned !== "false") throw new HttpError(BAD_REQUEST_400, "banned must be true or false");
    return banned === "true";
}

/**
 * Builds a page from the rows read with one more than its size, which tells whether there is a next page.
 * @returns the rows of the page, and the cursor of the next page (null on the last one)
 */
export function toPage<T extends { username: string }>(rows: T[], pageSize: number): { rows: T[]; nextCursor: string | null } {
    if (rows.length <= pageSize) return { rows, nextCursor: null };
    const page = rows.slice(0, pageSize);
    return { rows: page, nextCursor: page[page.length - 1].username };
}
