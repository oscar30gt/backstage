// Runs once per `pnpm test`, before and after every test file.
// Roles belong to the whole server, not to a database, so they are created here instead of in each test database.
//
// If the roles already exist (e.g. left by a run that crashed), every test is skipped:
// `pnpm test --drop-roles` drops them first.

import type { TestProject } from "vitest/node";
import type { Client } from "pg";
import { ROLES, sqlScript, testDatabases, withAdmin } from "./admin.ts";

declare module "vitest" {
    export interface ProvidedContext {
        /** Whether every test must be skipped, because the roles existed before the run */
        skipAll: boolean;
    }
}

/** Whether this run created the roles, and so must drop them */
let createdRoles = false;

/** The roles that exist */
async function existingRoles(admin: Client): Promise<string[]> {
    const { rows } = await admin.query<{ rolname: string }>(`SELECT rolname FROM pg_roles WHERE rolname = ANY($1)`, [ROLES]);
    return rows.map(r => r.rolname);
}

/**
 * Drops the roles. The test databases are the only ones they have privileges on,
 * so those privileges are dropped first (DROP OWNED works per database).
 */
async function dropRoles(admin: Client): Promise<void> {
    const roles = await existingRoles(admin);
    if (roles.length === 0) return;
    for (const database of await testDatabases(admin)) {
        await withAdmin(database, db => db.query(`DROP OWNED BY ${roles.join(", ")}`));
    }
    await admin.query(`DROP ROLE ${roles.join(", ")}`);
}

export async function setup(project: TestProject): Promise<void> {
    await withAdmin("postgres", async admin => {
        if (process.env.TESTS_DROP_ROLES) await dropRoles(admin);

        const roles = await existingRoles(admin);
        if (roles.length > 0) {
            console.warn(`\n⚠ The roles ${roles.join(", ")} already exist: every test is skipped. Run \`pnpm test --drop-roles\` to drop them first.\n`);
            project.provide("skipAll", true);
            return;
        }

        await admin.query(sqlScript("init/roles.sql"));
        createdRoles = true;
        project.provide("skipAll", false);
    });
}

export async function teardown(): Promise<void> {
    if (!createdRoles) return;
    await withAdmin("postgres", async admin => {
        try {
            await admin.query(`DROP ROLE IF EXISTS ${ROLES.join(", ")}`);
        } catch (e) {
            console.warn(`\n⚠ Couldn't drop the roles (${(e as Error).message}). Run \`pnpm test --drop-roles\` to drop them.\n`);
        }
    });
}
