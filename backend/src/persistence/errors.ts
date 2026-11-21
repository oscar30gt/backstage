/**
 * An error thrown by `Database.transaction` for data that cannot be stored.
 * Any other error (a lost connection, a bug in a query...) is thrown as it is.
 */
export abstract class DatabaseError extends Error {

    public constructor(message: string, options?: ErrorOptions) {
        super(message, options);
        this.name = new.target.name;
    }
}

/**
 * A reference to something that does not exist, e.g. a post by a user that is not registered.
 */
export class ReferenceNotFoundError extends DatabaseError {

    /** The field of the reference, e.g. "reported_user" */
    public readonly target: string;

    public constructor(target: string, options?: ErrorOptions) {
        super(`${target} not found`, options);
        this.target = target;
    }
}

/**
 * A required value that is missing.
 */
export class MissingValueError extends DatabaseError {

    /** The field without a value, e.g. "name" */
    public readonly field: string;

    public constructor(field: string, options?: ErrorOptions) {
        super(`${field} is required`, options);
        this.field = field;
    }
}

/**
 * A value that breaks a rule of the data (e.g. the format of usernames), or that is malformed (e.g. not a uuid).
 */
export class InvalidValueError extends DatabaseError {

    /** The broken rule, e.g. "users_username_format", or null if the value is malformed */
    public readonly rule: string | null;

    public constructor(rule: string | null, options?: ErrorOptions) {
        super(rule === null ? "Malformed value" : `Value breaks ${rule}`, options);
        this.rule = rule;
    }
}
