import { Pool, types as pgTypes, type PoolClient, type QueryResultRow } from "pg";

// Return bigint (int8) values as numbers instead of strings, as the VOs expect.
// Identity ids and COUNT(*) results never get past Number.MAX_SAFE_INTEGER.
pgTypes.setTypeParser(pgTypes.builtins.INT8, Number);

/**
 * One pool per process, reused by every request.
 * Created when first needed via `getPool`, so DATABASE_URL can be set after this module is loaded (e.g. by the tests)
 */
let pool: Pool | null = null;

/**
 * Accesses or creates the pool of the process.
 */
function getPool(): Pool {
    if (pool === null) {
        pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
        // An idle pooled connection may be closed by the server. Without a listener Node could crash
        pool.on("error", (e) => console.error("Idle database connection lost:", e.message));
    }
    return pool;
}

/**
 * A connection inside a transaction. Only Database.transaction creates them.
 *
 * Usage:
 *
 *     const artist = await Database.transaction(db => ArtistDAO.findByUsername(db, username));
 *
 *     await Database.transaction(async db => {
 *         await UserDAO.setArtistRequest(db, username, null, false);
 *         await ArtistDAO.insert(db, artist);
 *     });
 */
export class Database {

    readonly #client: PoolClient;

    // Private constructor: only Database.transaction creates them
    private constructor(client: PoolClient) {
        this.#client = client;
    }

    /**
     * Runs `work` in a transaction.
     * It is committed if `work` succeeds and rolled back if it throws.
     * @param work the function to run in the transaction, given a Database instance
     * @returns what `work` returns
     */
    static async transaction<T>(work: (db: Database) => Promise<T>): Promise<T> {
        const client = await getPool().connect();

        try {
            await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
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
     * A later transaction creates a new pool.
     */
    static async end(): Promise<void> {
        const current = pool;
        pool = null;
        await current?.end();
    }

    /**
     * Runs a SQL statement and returns the resulting rows.
     * @param sql the statement, with $1, $2... placeholders
     * @param params the values for the placeholders, in order
     * @returns the resulting rows
     */
    async query<T extends QueryResultRow = QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
        return (await this.#client.query<T>(sql, params)).rows;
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
        return (await this.#client.query(sql, params)).rowCount ?? 0;
    }
}