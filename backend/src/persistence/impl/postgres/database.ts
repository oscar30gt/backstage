import { Pool, types as pgTypes, type PoolClient, type QueryResultRow } from "pg";
import type { Database, Transaction } from "../../database.ts";
import { toDatabaseError } from "./errors.ts";

// Return bigint (int8) values as numbers instead of strings, as the VOs expect.
// Identity ids and COUNT(*) results never get past Number.MAX_SAFE_INTEGER.
pgTypes.setTypeParser(pgTypes.builtins.INT8, Number);


// -------- Transaction ------------------------------------------------------------------


/**
 * PostgreSQL implementation of `Transaction`: a transaction on a connection of the pool,
 * which runs the SQL of the PostgreSQL DAOs. Only `PgDatabase.transaction` creates them.
 */
export class PgTransaction implements Transaction {

    /** The connection of the transaction. */
    private readonly client: PoolClient;

    public constructor(client: PoolClient) {
        this.client = client;
    }

    /**
     * Runs a SQL statement and returns the resulting rows.
     * @param sql the statement, with $1, $2... placeholders
     * @param params the values for the placeholders, in order
     * @returns the resulting rows
     */
    public async query<T extends QueryResultRow = QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
        return (await this.client.query<T>(sql, params)).rows;
    }

    /**
     * Runs a SQL statement and returns its first row, or null if there are none
     * @param sql the statement, with $1, $2... placeholders
     * @param params the values for the placeholders, in order
     * @returns the first row, or null if there are none
     */
    public async queryOne<T extends QueryResultRow = QueryResultRow>(sql: string, params: unknown[] = []): Promise<T | null> {
        return (await this.client.query<T>(sql, params)).rows[0] ?? null;
    }

    /**
     * Runs a SQL statement that changes data and returns the number of affected rows
     * @param sql the statement, with $1, $2... placeholders
     * @param params the values for the placeholders, in order
     * @returns the number of affected rows
     */
    public async exec(sql: string, params: unknown[] = []): Promise<number> {
        return (await this.client.query(sql, params)).rowCount ?? 0;
    }
}


// -------- Database ---------------------------------------------------------------------


/**
 * PostgreSQL implementation of `Database`: a pool of connections, each transaction on one of them.
 */
export class PgDatabase {

    // Private constructor: static class
    private constructor() { }

    // ---- Pool ----

    /** One pool per process. Created when first needed via `getPool`. */
    private static pool: Pool | null = null;

    /**
     * Accesses or creates the pool of the process.
     */
    private static getPool(): Pool {
        if (PgDatabase.pool === null) {
            PgDatabase.pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
            PgDatabase.pool.on("error", (e) => console.error("Idle database connection lost:", e.message));
        }
        return PgDatabase.pool;
    }

    /**
     * Closes every connection of the pool of the process.
     * Call it when the process is done with the database: open connections keep Node running,
     * and are lost if the database closes them. A later transaction creates a new pool.
     */
    public static async end(): Promise<void> {
        const current = PgDatabase.pool;
        PgDatabase.pool = null;
        await current?.end();
    }

    // ---- Transactions ----

    /**
     * Runs `work` in a transaction.
     * It is committed if `work` succeeds and rolled back if it throws.
     * PostgreSQL errors of data that cannot be stored are thrown as `DatabaseError`s.
     * @param work the function to run in the transaction, given the transaction
     * @returns what `work` returns
     */
    public static async transaction<T>(work: (t: PgTransaction) => Promise<T>): Promise<T> {
        const client = await PgDatabase.getPool().connect();

        try {
            await client.query("BEGIN"); // Transaction start
            const result = await work(new PgTransaction(client));
            await client.query("COMMIT"); // Transaction end

            client.release();
            return result;
        }

        catch (e) {
            // If even ROLLBACK fails the connection is broken: destroy it instead of reusing it
            await client.query("ROLLBACK").then(
                () => client.release(),
                () => client.release(true)
            );
            throw toDatabaseError(e);
        }
    }
}

PgDatabase satisfies Database;