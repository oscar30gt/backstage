import type { ErrorRequestHandler, RequestHandler } from "express";
import { InvalidValueError, MissingValueError, ReferenceNotFoundError } from "../persistence/errors.ts";


// -------- HTTP status codes ------------------------------------------------------------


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

/** 
 * Answers 404 to any route that does not exist 
 */
export const notFound: RequestHandler = () => {
    throw new HttpError(NOT_FOUND_404, "Not found");
};

/** 
 * Maps the errors thrown by the routes to `{ "error": "message" }` responses 
 */
export const errorHandler: ErrorRequestHandler = (e, _, res, next) => {
    const [status, error] = describe(e);
    if (status === INTERNAL_SERVER_ERROR_500) console.error(e);
    res.status(status).json({ error });
};

/** 
 * Message for a username that does not follow the format of the database 
 */
export const INVALID_USERNAME = "Invalid username: use 3 to 30 lowercase letters, digits or underscores";

/**
 * Messages for the rules of the data that user input can break. Breaking any other one is a bug (500)
 */
const CONSTRAINT_MESSAGES: Record<string, string> = {
    users_username_format: INVALID_USERNAME,
    users_name_length: "name must be at most 60 characters",
    url_length: "URLs must be at most 512 characters",
    users_settings_size: "settings must be at most 4 KB",
    concerts_venue_meta: "venue.meta must be a JSON object of at most 1 KB",
    genre_valid: "Unknown genre",
};

/**
 * The status and message of an error
 */
function describe(e: any): [number, string] {
    if (e instanceof HttpError) return [e.status, e.message];
    if (e?.type === "entity.parse.failed") return [BAD_REQUEST_400, "Invalid JSON body"];    // from express.json()
    if (e instanceof ReferenceNotFoundError) return [NOT_FOUND_404, `${capitalize(e.target.replaceAll("_", " "))} not found`];
    if (e instanceof MissingValueError) return [BAD_REQUEST_400, `${e.field} is required`];
    if (e instanceof InvalidValueError) {
        if (e.rule === null) return [BAD_REQUEST_400, "Invalid value"];                      // malformed value, e.g. not a uuid
        if (Object.hasOwn(CONSTRAINT_MESSAGES, e.rule)) return [BAD_REQUEST_400, CONSTRAINT_MESSAGES[e.rule]];
    }
    return [INTERNAL_SERVER_ERROR_500, "Internal error"];
}

/**
 * The text with its first letter in uppercase: "reported user" -> "Reported user"
 */
function capitalize(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1);
}
