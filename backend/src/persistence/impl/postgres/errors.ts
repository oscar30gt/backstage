import { DatabaseError as PgError } from "pg";
import { InvalidValueError, MissingValueError, ReferenceNotFoundError } from "../../errors.ts";

/** PostgreSQL error codes of the data that cannot be stored */
const FOREIGN_KEY_VIOLATION = "23503";
const NOT_NULL_VIOLATION = "23502";
const CHECK_VIOLATION = "23514";
const INVALID_TEXT_REPRESENTATION = "22P02";

/**
 * Translates a PostgreSQL error into the `DatabaseError` it means. The original error is kept as `cause`.
 * @param e the error thrown by a query
 * @returns the `DatabaseError`, or `e` itself if it means none
 */
export function toDatabaseError(e: unknown): unknown {
    if (!(e instanceof PgError)) return e;

    const cause = { cause: e };
    switch (e.code) {
        case FOREIGN_KEY_VIOLATION: return new ReferenceNotFoundError(foreignKeyColumn(e), cause);
        case NOT_NULL_VIOLATION: return new MissingValueError(e.column ?? "value", cause);
        case CHECK_VIOLATION: return new InvalidValueError(e.constraint ?? null, cause);
        case INVALID_TEXT_REPRESENTATION: return new InvalidValueError(null, cause);
        default: return e;
    }
}

/**
 * The column of a broken foreign key, from its default name `<table>_<column>_fkey`: "post", "reported_user"...
 */
function foreignKeyColumn(e: PgError): string {
    if (e.constraint === undefined || e.table === undefined) return "reference";
    return e.constraint.slice(e.table.length + 1, -"_fkey".length);
}
