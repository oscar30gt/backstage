/**
 * Base class of the errors raised by the DAOs for problems with the data they were given.
 * Each DAO writes its own message, saying what it could not do.
 * Failures of the database itself (a lost connection, a broken query) are not DAOErrors:
 * they reach the caller as they are.
 */
export class DAOError extends Error {

    constructor(message: string) {
        super(message);
        this.name = new.target.name;
    }
}

/** A DAO could not create a row because it already exists, or one of its unique values is taken */
export class DuplicateError extends DAOError { }
