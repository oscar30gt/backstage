import { Authentication } from "./authentication";

/** Thrown when the backend rejects a request. Its message can be shown to the user. */
export class ApiError extends Error {
    name = "ApiError";

    /** @param status HTTP status of the response (400 invalid, 401 not logged in, 409 conflict...). */
    constructor(message: string, readonly status: number) {
        super(message);
    }
}

/**
 * Base URL of the backend API, called straight from the browser (the API allows it with CORS).
 * `NEXT_PUBLIC_API_URL` can point it elsewhere, e.g. `http://localhost:3000/api` for a local copy.
 */
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "https://sisinf-backstage-api.vercel.app/api";

/** Options of `request`. */
export interface RequestOptions {
    /** HTTP method. Defaults to GET. */
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    /** Sent as JSON. */
    body?: unknown;
    /** Send the session token. Throws a 401 `ApiError` if nobody is logged in. */
    auth?: boolean;
}

/**
 * Sends a request to the backend.
 * @param path path after `/api`, e.g. `/users/me`.
 * @returns the response body, or `null` on 404.
 * @throws {ApiError} if the backend answers with an error.
 */
export async function request<T>(path: string, { method = "GET", body, auth = false }: RequestOptions = {}): Promise<T | null> {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (auth) {
        const token = await Authentication.getSessionToken();
        if (!token) throw new ApiError("You're not logged in", 401);
        headers["Authorization"] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_URL}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.status === 404) return null;

    // Errors come as { "error": "..." }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new ApiError(data.error ?? `Request failed (${response.status})`, response.status);
    return data as T;
}
