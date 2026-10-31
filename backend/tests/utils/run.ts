// Runs the tests: `pnpm test [--drop-roles] [vitest options]`.
//
// Vitest rejects options it does not know, so the ones of the tests are taken out here
// and passed as environment variables:
//
//   --drop-roles    Drops the roles left by a previous run, instead of skipping every test.

import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const FLAGS = { "--drop-roles": "TESTS_DROP_ROLES" } as const;

const env = { ...process.env };
const args = process.argv.slice(2).filter(arg => {
    if (!Object.hasOwn(FLAGS, arg)) return true;
    env[FLAGS[arg as keyof typeof FLAGS]] = "1";
    return false;
});

// The vitest binary, run with this same Node
const vitest = join(dirname(createRequire(import.meta.url).resolve("vitest/package.json")), "vitest.mjs");

const { status } = spawnSync(process.execPath, [vitest, "run", ...args], { stdio: "inherit", env });
process.exit(status ?? 1);
