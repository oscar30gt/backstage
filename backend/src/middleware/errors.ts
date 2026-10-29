import type { ErrorRequestHandler, RequestHandler } from "express";
import { DuplicateError } from "../lib/daoError.ts";

// ------- HTTP status codes ------------------------------------------------------------

export const CREATED_201 = 201;
export const NO_CONTENT_204 = 204;
export const BAD_REQUEST_400 = 400;
export const UNAUTHORIZED_401 = 401;
export const FORBIDDEN_403 = 403;
export const NOT_FOUND_404 = 404;
export const CONFLICT_409 = 409;
export const INTERNAL_SERVER_ERROR_500 = 500;

/**
 * An error with the HTTP status to answer with.
 */
export class HttpError extends Error {

    readonly status: number;

    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}

/** Answers 404 to any route that does not exist */
export const notFound: RequestHandler = () => {
    throw new HttpError(NOT_FOUND_404, "Not found");
};

/** Maps the errors thrown by the routes to `{ "error": "message" }` responses */
export const errorHandler: ErrorRequestHandler = (e, _, res, next) => {
    const [status, error] = describe(e);
    if (status === INTERNAL_SERVER_ERROR_500) console.error(e);
    res.status(status).json({ error });
};

/** The status and message of an error */
function describe(e: any): [number, string] {
    if (e instanceof HttpError) return [e.status, e.message];
    if (e instanceof DuplicateError) return [CONFLICT_409, e.message];
    if (e?.type === "entity.parse.failed") return [BAD_REQUEST_400, "Invalid JSON body"];    // from express.json()
    if (e?.code === "42501") return [FORBIDDEN_403, "Not allowed"];                          // row level security denied the write
    if (e?.constraint === "users_username_format") {
        return [BAD_REQUEST_400, "Invalid username: use 3 to 30 lowercase letters, digits or underscores"];
    }
    if (e?.code === "23502") return [BAD_REQUEST_400, `${e.column} is required`];            // null in a NOT NULL column
    if (e?.code === "22P02") return [BAD_REQUEST_400, "Invalid value"];                      // malformed value, e.g. not a uuid
    return [INTERNAL_SERVER_ERROR_500, "Internal error"];
}
