# mutation-testing

The StrykerJS setup shared by the four Vitest workspaces (`apps/website`, `apps/labs-hub`,
`packages/matrix-design-system`, `packages/labs-catalog`), and the command that runs it on a Work Unit's changed
lines. Private: it is never published to npm.

Mutation testing changes a line of source (flips a condition, empties a block, swaps an operator) and runs the tests.
A mutant that no test notices is a Surviving Mutant: the test suite runs that line without checking what it does.
Here it is **input to the review, not a check**: there is no score threshold, nothing in `ci.yml` or the pre-push hook
runs it, and its results live in the pull request description, never in the repository. The decision and its reasons
are [ADR-0003](../../packages/agent-tooling/docs/adr/0003-mutation-testing-is-review-input.md).

## The command

Run it from the repository root:

```bash
npm run test:mutation -- --changed <baseSha>
npm run test:mutation -- <repo-relative-path>[:<startLine>-<endLine>] [more paths…]
```

- `--changed <baseSha>` mutates the lines added or modified since `<baseSha>`: `git diff -U0 <baseSha>`, the base
  against the working tree, so uncommitted edits count (a new file must at least be staged). Only
  `<workspace>/src/**/*.{ts,tsx}` of the four workspaces is kept; tests, specs, stories, `.d.ts` files and
  `src/test-utils/**` never are. When nothing qualifies, Stryker does not start.
- A path mutates that file, or only the given lines of it. Paths are relative to the repository root, for example
  `apps/website/src/lib/pagination/paginate.ts:10-30`.

It builds what each target workspace depends on (`turbo run build --filter=<workspace>^...`), then runs Stryker inside
each target workspace with workspace-relative `--mutate` ranges. It does not use Turborepo's per-workspace fan-out,
which would hand the same paths to every workspace.

- **Next.js dynamic segments.** Stryker reads every `--mutate` entry as a minimatch glob, so `[tag]` or `[[...path]]`
  would match nothing. The runner escapes each glob character as a one-character class (`[tag]` becomes `[[]tag[]]`)
  and spawns Stryker's binary directly, never through `npx`, whose `sh -c` would expand the escape back into `[tag]`.
  A path that does not exist is an `error`, not a silent empty run.
- **Whole-suite dry run.** The shared config sets `vitest.related: false`: Stryker's first run executes the
  workspace's whole suite (about 1,700 tests and 85 seconds in the website, a second in the others) instead of only the
  tests that import a mutated file. Without it, changed code that no test imports makes Stryker stop with "No tests were
  executed", and an `error` would hide the strongest signal there is.
- **What a mutant costs.** A mutant in a function or a component runs only the tests that cover it (`perTest`), which
  is fast. Two kinds rerun the whole suite instead: a **static** mutant, in code that runs when its module loads (a
  page's `export const metadata`, a configuration object, a module-level array), which Stryker cannot hot-swap; and,
  when no test loads any mutated file of the run, **every** mutant, because Stryker has no coverage data at all and so
  runs every test against each one. Such a mutant reads `Survived`, not ` (no coverage)`: that suffix appears only when
  the run also has coverage data for another file. In the website a whole-suite mutant takes about two minutes of wall
  time at the default concurrency of 4 (measured: 4 static mutants in 118 seconds, 8 mutants of a file no test loads in
  244 seconds, two waves of four), that is about 30 seconds per mutant on top of the 85 seconds of dry run. A line with
  many string literals (a configuration object) therefore costs minutes. The other workspaces run their whole suite in
  a second, so for them it costs nothing.
- **The website's timeout.** Stryker gives a mutant `timeoutFactor × net time + timeoutMS + the dry run's overhead`,
  about 95 seconds in the website, and counts a `Timeout` as detected. Four whole-suite mutants at once need about two
  minutes, so with the default `timeoutMS` of 5 seconds every one of them timed out and the run read as clean. The
  website's `stryker.config.mjs` sets `timeoutMS: 180000` (a timeout of about 4.5 minutes, twice the measured time),
  so such mutants finish and report `Survived` or `Killed`. `ignoreStatic` stays off: it would mark static mutants
  `Ignored`, which takes them out of the report. As a safety net the runner lists a `Timeout` as a Surviving Mutant
  too (see the output contract), so a timeout can never read as a clean report. The cost: a mutant that really loops
  forever now takes the longer timeout before it is reported.

Stryker copies the workspace into a gitignored `.stryker-tmp/` inside it and removes it when the run ends; a killed run
can leave it behind. The JSON report it reads (`reports/mutation/mutation.json`) is deleted too.

## The output contract

Stryker's own output may come first. Standard output always ends with this block, which agents read:

```
Mutation testing: ran
Surviving Mutants: 3
M1 apps/website/src/lib/x.ts:12:9 ConditionalExpression → false
M2 apps/website/src/lib/x.ts:20:5 BlockStatement → {} (no coverage)
M3 apps/website/src/lib/x.ts:31:12 StringLiteral → "" (timeout)
```

- A Surviving Mutant is every mutant Stryker reports as `Survived`, `NoCoverage` or `Timeout`. The line has no suffix
  for `Survived`, ` (no coverage)` for `NoCoverage` (no test covers it) and ` (timeout)` for `Timeout`. Stryker counts a
  timeout as detected, but a mutant that reruns the whole suite can hit its timeout without any test noticing it, so
  the runner never reads one as a clean report. Label a ` (timeout)` survivor like any other (a mutant that makes the
  code loop forever is killed).
- The ids `M1…` are numbered per run, in file and line order, across workspaces. The line is
  `<file>:<line>:<column> <mutator> → <replacement>`, the replacement being the mutated code, put on one line and cut
  to 60 characters.
- A run with no survivor prints `Surviving Mutants: 0`.
- Otherwise the block is a single line: `Mutation testing: skipped (<reason>)` or `Mutation testing: error (<reason>)`.
- The exit code is 0 when it ran (with or without survivors) or skipped, and 1 on error: Stryker crashed, a report is
  missing, git failed.

## What it holds

- `createStrykerConfig({ ignorePatterns, mutate, concurrency, timeoutMS })`: the base options of every workspace's
  `stryker.config.mjs` (the Vitest runner, per-test coverage, the JSON and clear-text reporters, no TypeScript
  checker). `STRYKER_CONCURRENCY` overrides the 4 Vitest workers.
- `mutation-testing/class-name-ignorer`: a Stryker ignorer that skips every mutant inside a JSX `className`, where a
  surviving mutant says nothing about behaviour. Visible text, `aria-label`s and config values stay mutated.
- The runner behind the command: pure, unit-tested functions (diff hunks to line ranges, path to workspace,
  `--mutate` arguments, `mutation.json` to Surviving Mutants and the output block) and a thin shell that spawns git,
  Turborepo and Stryker.
