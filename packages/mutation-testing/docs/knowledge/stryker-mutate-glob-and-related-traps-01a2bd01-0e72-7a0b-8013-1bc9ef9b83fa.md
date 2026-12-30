---
schemaVersion: 1
id: 01a2bd01-0e72-7a0b-8013-1bc9ef9b83fa
title: stryker-mutate-glob-and-related-traps
summary: Stryker 10 traps behind npm run test:mutation — --mutate is a glob ([param] never matches, `[!]` is no escape), related:true errors on untested files, website whole-suite mutants Timeout unless timeoutMS is raised (Timeout must be a survivor)
type: pitfall
status: active
topics:
  - stryker
applies-to: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

Silent traps in any runner that hands file paths to StrykerJS (`npm run test:mutation`, `packages/mutation-testing`):

1. **`--mutate` entries are globs, never literal paths.** `core/dist/src/config/file-matcher.js` does
   `minimatch(normalizeFileName(path.resolve(file)), normalizeFileName(path.resolve(pattern)))`. A Next.js dynamic
   segment (`src/app/blog/tag/[tag]/page.tsx`, `src/app/markdown/[[...path]]/route.ts`) is a character class, so the
   file never matches: Stryker logs only `WARN Glob pattern ... did not result in any files` and carries on with the
   other targets. Backslash escaping does NOT work (normalizeFileName turns `\` into `/`); one-character classes do
   (`[` → `[[]`, `]` → `[]]`, also for `(`, `)`, `*`, `?`, `{`, `}`), verified on 10.1.1 — but NOT `!`: `[!]` opens a
   negated class and never matches a literal `!`. `npx` re-expands an escaped glob through `sh -c`, so spawn
   `node_modules/.bin/stryker` directly.
2. **`@stryker-mutator/vitest-runner` defaults `vitest.related: true`.** When no test reaches any mutated file of the
   workspace, Stryker throws `ConfigError: No tests were executed` and exits 1. With `related: false` and no test
   loading ANY mutated file, Stryker has no coverage data at all: every mutant runs the whole suite and the JSON report
   mutants carry no `coveredBy` field (a loaded sibling target restores coverage data, and they read NoCoverage).
3. **Whole-suite (or whole-reload) mutant runs Timeout on the website.** Per-mutant timeout = `timeoutFactor` (1.5) ×
   net + `timeoutMS` (5 s) + the dry run's overhead, i.e. barely above ONE dry run's wall time; four concurrent runs
   overshoot it. Hit by trap 2's no-coverage-data case AND by every static mutant (module-level code: `export const
   metadata`, configuration objects), with `related` true or false. Timeout counts as detected, and the runner's
   contract counted only Survived/NoCoverage, so the block read `Surviving Mutants: 0`. Verified 2026-12-08:
   `apps/website/src/app/offline/page.tsx:6-9` (8/8 Timeout) and `src/types/configuration/tracking.ts:7-10` (4/4).
   The fix that landed: the website's `stryker.config.mjs` raises `timeoutMS` (whole-suite timeout ≈ 4.5 min vs ≈ 2 min
   per wave of four), and the runner lists `Timeout` as a Surviving Mutant suffixed ` (timeout)` (plan amendment). If
   either is reverted, the two probes above flip back. The formula lives in `core/dist/src/mutants/mutant-test-planner.js`
   (`createMutantRunPlan`); static and no-coverage plans use `timeSpentAllTests` as net. Other workspaces are NOT "a
   second": the design system's dry run is ≈ 42 s (556 tests); 4 static mutants finished in 29 s against a ≈ 50 s
   default timeout, so a loaded machine can push them to ` (timeout)`.

**Why:** found in the WU1 Unit Reviews of the mutation-testing delivery (2026-12-08); the runner's unit tests use fakes,
and the implementer validated fixes only in labs-hub, whose suite takes a second and never times out.

**How to apply:** probe port-free and build-free. Config probe: a scratchpad `probe.config.mjs` importing the
workspace's `stryker.config.mjs` (absolute path), spreading it, setting `jsonReporter.fileName` to the scratchpad;
run `../../node_modules/.bin/stryker run <probe> --mutate <path>` in the workspace. Runner probe: a scratchpad `.mts`
(tsx refuses top-level await in `.ts`) importing `src/run.ts` + `src/node-environment.ts` and overriding `run` to
return 0 for the `npx turbo run build` call, run with `node_modules/.bin/tsx`. Always probe the WEBSITE (≈85 s dry
run) for: an untested page, a static mutant, a bracketed path; read the clear-text table's `# timeout` column. To
check a report-parsing change against REAL Stryker output for free, keep a run's `mutation.json` in the scratchpad and
feed it to `readSurvivors` + `formatOutcome` from a tsx `.mts`. Run website probes one at a time: two concurrent
whole-suite runs distort each other's timing. See [[stryker-sandbox-cwd-vs-fixed-depth]].
