import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Every test file writes to the one shared seeded database, so run files one at a time.
    fileParallelism: false,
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
