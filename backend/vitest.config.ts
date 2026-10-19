import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { defineConfig } from "vitest/config";
import { RLS_ROLE, SEARCH_PATH } from "./tests/utils/constants.ts";

// Tests run against a local PostgreSQL (.tests.env), never against Supabase.
// DATABASE_URL there connects as postgres.
// Read explicitly (not process.loadEnvFile) so it always wins over a DATABASE_URL
// already set in the shell, and is found wherever vitest is run from.
const testsEnv = parseEnv(readFileSync(new URL(".tests.env", import.meta.url), "utf8"));
const adminUrl = testsEnv.DATABASE_URL;
if (!adminUrl) {
    throw new Error(".tests.env has no DATABASE_URL");
}

// The preamble drops every table: refuse anything but a local database
const host = new URL(adminUrl).hostname;
if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(host)) {
    throw new Error(`Tests only run against a local database, not ${host}`);
}

// The preamble runs in this process, as postgres, to rebuild the database
process.env.DATABASE_URL = adminUrl;

// The tests run in workers: each connection logs in as postgres but immediately
// switches to RLS_ROLE, which has no privileges to bypass RLS
const appUrl = new URL(adminUrl);
appUrl.searchParams.set("options", `-c role=${RLS_ROLE} -c search_path=${SEARCH_PATH}`);

export default defineConfig({
    test: {
        include: ["tests/**/*.test.ts"],
        globalSetup: ["tests/utils/preamble.ts"],
        env: { DATABASE_URL: appUrl.toString() },
        // Every test file shares the same database
        fileParallelism: false,
    },
});
