import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Every test file writes to the one shared seeded database, so run files one at a time.
    fileParallelism: false,
    // Core runs `next dev`, which compiles a route the first time it is hit. On a busy machine that
    // first request alone can pass vitest's 5 s default, so give each test more room.
    testTimeout: 20_000,
    hookTimeout: 30_000,
    // The course's tests, published after a milestone closes, run only through `pnpm test:hidden`.
    exclude: [...configDefaults.exclude, "hidden-tests/**"],
    reporters: ["default", "junit"],
    outputFile: {
      junit: "./junit.xml",
    },
    junit: {
      classnameTemplate: "{filepath}",
    },
  },
});
