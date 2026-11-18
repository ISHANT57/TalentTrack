export default {
  forbidden: [
    { name: "no-cross-module-internals", severity: "error",
      from: { path: "^src/modules/([^/]+)/" },
      to:   { path: "^src/modules/([^/]+)/(?!index\\.ts$).+",
              pathNot: "^src/modules/$1/" } },
    { name: "no-http-between-modules", severity: "error",
      from: { path: "^src/modules/" },
      to:   { path: "^src/lib/internal-http" } },
    { name: "notifications-is-a-leaf", severity: "error",
      from: { path: "^src/modules/notifications/" },
      to:   { path: "^src/modules/(candidates|scheduling)/" } },
    // The three rules above only apply under src/modules/, which is empty
    // (.gitkeep only), so none of them can fire yet. This rule makes
    // `make boundaries` fail on the current tree: src/lib/internal-http.ts has no
    // importer inside the scanned `src` tree (only services/core imports it,
    // outside this scan) and no imports of its own, so it is an orphan.
    // src/lib/matching-client.ts is excluded from this rule before the file
    // exists. Once added it would be an orphan for the same reason and would
    // fail `make boundaries` for no useful reason. It still falls under the
    // other rules.
    { name: "no-orphans", severity: "error",
      from: { orphan: true, pathNot: "^src/lib/matching-client\\.ts$" },
      to: {} }
  ],
  options: { tsPreCompilationDeps: true, tsConfig: { fileName: "tsconfig.json" } }
};
