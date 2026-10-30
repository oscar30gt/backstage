import { Pool, types as pgTypes, type PoolClient, type QueryResultRow } from "pg";

// Return bigint (int8) values as numbers instead of strings, as the VOs expect.
// Identity ids and COUNT(*) results never get past Number.MAX_SAFE_INTEGER.
pgTypes.setTypeParser(pgTypes.builtins.INT8, Number);

// One pool per process, created when the module is loaded and reused by every request
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3 });

// An idle pooled connection may be closed by the server. Without a listener Node could crash
pool.on("error", (e) => console.error("Idle database connection lost:", e.message));

/**
 * A connection inside a transaction. Only Database.transaction creates them.
 *
 * Usage:
 *
 *     const artists = await Database.transaction(db => ArtistDAO.findAll(db));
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
        const client = await pool.connect();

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