import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { defineConfig } from "vitest/config";

// Vitest only needs a DATABASE_URL to connect.
// Place a .env file in the tests folder.
const env = parseEnv(readFileSync("./tests/.env", "utf8"));

export default defineConfig({
    test: {
        env,
        fileParallelism: false, // Test files share one database
    },
});
