import type { RequestHandler } from "express";
import { NO_CONTENT_204 } from "./errors.ts";

/**
 * Websites allowed to call the API from the browser, from the `CORS_ORIGINS` environment
 * variable (comma separated, e.g. `https://backstage.vercel.app,http://localhost:3001`).
 * Defaults to the local frontend.
 */
const ALLOWED_ORIGINS = new Set(
    (process.env.CORS_ORIGINS ?? "http://localhost:3000,http://localhost:3001")
        .split(",")
        .map(origin => origin.trim())
        .filter(origin => origin !== "")
);

/**
 * Seconds the browser may remember a preflight answer, so it doesn't repeat the OPTIONS
 * request before every call. Browsers cap it (Chrome at 2 hours).
 */
const PREFLIGHT_MAX_AGE = 86400;

/**
 * CORS middleware. Lets the allowed websites call the API from the browser.
 * It also answers the browser's preflight (OPTIONS) requests directly, so they never reach
 * further middlewares.
 *
 * Requests from other websites still get their answer, but without the CORS headers,
 * so the browser hides it from the page.
 */
export const cors: RequestHandler = (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && ALLOWED_ORIGINS.has(origin)) {
        res.setHeader("Access-Control-Allow-Origin", origin);

        // The answer depends on the origin, so caches must not share it between websites
        res.setHeader("Vary", "Origin");
    }

    if (req.method !== "OPTIONS") return next();

    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE");
    res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
    res.setHeader("Access-Control-Max-Age", String(PREFLIGHT_MAX_AGE));
    res.status(NO_CONTENT_204).end();
};
