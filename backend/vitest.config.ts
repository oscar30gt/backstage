import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        // Local database, never Supabase
        env: parseEnv(readFileSync(".tests.env", "utf8")),
        // Test files share one database
        fileParallelism: false,
    },
});
