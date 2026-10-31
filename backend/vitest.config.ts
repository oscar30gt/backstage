import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { defineConfig } from "vitest/config";

// .env example:
//
// ```
// LOCAL_POSTGRES_SUPERUSER_PASSWORD=my_password
// ```
//
// Place a .env file in the tests folder.
const env = parseEnv(readFileSync("./tests/.env", "utf8"));

// The global setup runs in this process, so it needs the variables too (test.env only reaches the test files)
Object.assign(process.env, env);

export default defineConfig({
    test: {
        env,
        // Creates the roles before the test files and drops them after (see tests/utils/global-setup.ts)
        globalSetup: "./tests/utils/global-setup.ts",
        // Each test file has its own database, so they run in parallel
        hookTimeout: 60_000,
        // Calls recorded by the mocks (e.g. deleteSupabaseUser) start empty in every test
        clearMocks: true,
    },
});
