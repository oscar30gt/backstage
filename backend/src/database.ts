import { DatabaseError, Pool, types as pgTypes, type PoolClient, type QueryResultRow } from "pg";

export class DAOError extends Error {
    readonly code: string | undefined;
    readonly constraint: string | undefined;

    constructor(message: string, options: { cause: unknown; code?: string; constraint?: string }) {
        super(message, { cause: options.cause });
        this.name = "DAOError";
        this.code = options.code;
        this.constraint = options.constraint;
    }
}

function toDAOError(e: unknown): never {
    if (e instanceof DatabaseError) {
        throw new DAOError(e.message, {
            cause: e,
            code: e.code,
            constraint: e.constraint,
        });
    }

    throw e;
}

// Return bigint (int8) values as numbers instead of strings, as the VOs expect.
// Identity ids and COUNT(*) results never get past Number.MAX_SAFE_INTEGER.
pgTypes.setTypeParser(pgTypes.builtins.INT8, Number);

// One pool per process, created when the module is loaded and reused by every request
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// An idle pooled connection may be closed by the server. Without a listener Node could crash
pool.on("error", (e) => console.error("Idle database connection lost:", e.message));

/**
 * A connection inside a transaction, run on behalf of a user. Only Database.asUser creates them.
 *
 * Usage:
 *
 *     const artists = await Database.asUser(uid, db => ArtistDAO.findAll(db));
 *
 *     await Database.asUser(uid, async db => {
 *         await UserDAO.insert(db, user);
 *         await SettingsDAO.insert(db, { owner: user.username });
 *     });
 */
export class Database {

    readonly #client: PoolClient;

    // Private constructor: only Database.asUser creates them
    private constructor(client: PoolClient) {
        this.#client = client;
    }

    /**
     * Runs `work` in a transaction as an anonymous user (no Supabase Auth user).
     * It is committed if `work` succeeds and rolled back if it throws.
     * @param work the function to run in the transaction, given a Database instance
     * @returns what `work` returns
     */
    static async asAnonymous<T>(work: (db: Database) => Promise<T>): Promise<T> {
        return Database.asUser(null, work);
    }

    /**
     * Runs `work` in a transaction as the given Supabase Auth user (null = anonymous).
     * It is committed if `work` succeeds and rolled back if it throws.
     * @param userId the Supabase Auth user ID, or null for anonymous
     * @param work the function to run in the transaction, given a Database instance
     * @returns what `work` returns
     */
    static async asUser<T>(userId: string | null, work: (db: Database) => Promise<T>): Promise<T> {
        const client = await pool.connect();

        try {
            await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");

            // Set current user for row-level security policies.
            // User is forgotten at COMMIT/ROLLBACK, before the connection is reused.
            await client.query("SELECT set_config('app.user_id', $1, true)", [userId ?? ""]);
            const result = await work(new Database(client));

            await client.query("COMMIT");
            client.release();
            return result;
        }

        catch (e) {
            // If even ROLLBACK fails the connection is broken: destroy it instead of reusing it
            await client.query("ROLLBACK").then(() => client.release(), () => client.release(true));
            throw e;
        }
    }

    /** 
     * Closes every connection. 
     * Call it once a script is done, or the pool will keep Node running. 
     */
    static async end(): Promise<void> {
        await pool.end();
    }

    /**
     * Runs a SQL statement and returns the resulting rows.
     * @param sql the statement, with $1, $2... placeholders
     * @param params the values for the placeholders, in order
     * @returns the resulting rows
     */
    async query<T extends QueryResultRow = QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
        try {
            return (await this.#client.query<T>(sql, params)).rows;
        }
        catch (e) {
            toDAOError(e);
        }
    }

    /** 
     * Runs a SQL statement and returns its first row, or null if there are none 
     * @param sql the statement, with $1, $2... placeholders
     * @param params the values for the placeholders, in order
     * @returns the first row, or null if there are none
     */
    async queryOne<T extends QueryResultRow = QueryResultRow>(sql: string, params: unknown[] = []): Promise<T | null> {
        return (await this.query<T>(sql, params))[0] ?? null;
    }

    /** 
     * Runs a SQL statement that changes data and returns the number of affected rows
     * @param sql the statement, with $1, $2... placeholders
     * @param params the values for the placeholders, in order
     * @returns the number of affected rows
     */
    async exec(sql: string, params: unknown[] = []): Promise<number> {
        try {
            return (await this.#client.query(sql, params)).rowCount ?? 0;
        }
        catch (e) {
            toDAOError(e);
        }
    }
}