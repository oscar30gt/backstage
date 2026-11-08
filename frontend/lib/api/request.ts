// Internal to `lib/api`: only `endpoints.ts` sends requests. The rest of the app uses `API`.

import { Authentication } from "../supabase/authentication";

/** Thrown when the backend rejects a request. Its message can be shown to the user. */
export class ApiError extends Error {
    name = "ApiError";

    /** @param status HTTP status of the response (400 invalid, 401 not logged in, 404 not found, 409 conflict...). */
    constructor(message: string, readonly status: number) {
        super(message);
    }
}

/**
 * Base URL of the backend API, called straight from the browser (the API allows it with CORS).
 */
const API_URL = process.env.NEXT_PUBLIC_API_DOMAIN
    ? `${process.env.NEXT_PUBLIC_API_DOMAIN}/api`
    : "https://sisinf-backstage-api.vercel.app/api";

/**
 * How an endpoint uses the session token:
 * - `"required"`: always sent. Throws a 401 `ApiError` without sending anything if nobody is logged in.
 * - `"optional"`: sent if someone is logged in (e.g. so admins see more).
 * - `"none"`: never sent.
 */
export type Auth = "required" | "optional" | "none";

/** A query parameter. Lists are sent comma separated, and `undefined` or `null` ones are left out. */
export type QueryValue = string | number | boolean | string[] | null | undefined;

/**
 * Options of `request`.
 */
export interface RequestOptions {

    /**
     * Query parameters, with the names the API uses.
     */
    query?: Record<string, QueryValue>;

    /**
     * Sent as JSON.
     */
    body?: unknown;

    /**
     * Whether to send the session token. Defaults to `"none"`.
     */
    auth?: Auth;
}

/** `path` with its query string, leaving out the missing parameters. */
function withQuery(path: string, query: RequestOptions["query"] = {}): string {
    const params = new URLSearchParams();
    for (const [name, value] of Object.entries(query)) {
        if (value === undefined || value === null) continue;
        params.set(name, Array.isArray(value) ? value.join(",") : String(value));
    }
    const search = params.toString();
    return search ? `${path}?${search}` : path;
}

/**
 * Sends a request to the backend.
 * @param path path after `/api`, e.g. `/users/me`. Path parameters must be encoded already.
 * @returns the response body, or `undefined` on 204 (no body).
 * @throws {ApiError} if the backend answers with an error (e.g. 404, or 403 when the account is banned).
 */
export async function request<T>(method: "GET" | "POST" | "PATCH" | "DELETE", path: string, { query, body, auth = "none" }: RequestOptions = {}): Promise<T> {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (auth !== "none") {
        const token = await Authentication.getSessionToken();
        if (token) headers["Authorization"] = `Bearer ${token}`;
        else if (auth === "required") throw new ApiError("You're not logged in", 401);
    }

    const response = await fetch(`${API_URL}${withQuery(path, query)}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.status === 204) return undefined as T;

    // Errors come as { "error": "..." }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new ApiError(data.error ?? `Request failed (${response.status})`, response.status);
    return data as T;
}
