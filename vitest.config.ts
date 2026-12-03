import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
    testTimeout: 20000,
    // tests never touch the real run store or the shared SQLite cache
    env: {
      HARNESS_RUNS_DIR: mkdtempSync(join(tmpdir(), "hindsight-runs-")),
      DATABASE_PATH: join(mkdtempSync(join(tmpdir(), "hindsight-db-")), "test.sqlite"),
    },
  },
});
