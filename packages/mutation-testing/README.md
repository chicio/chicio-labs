# mutation-testing

The StrykerJS setup shared by the four Vitest workspaces (`apps/website`, `apps/labs-hub`,
`packages/matrix-design-system`, `packages/labs-catalog`), and the command that runs it on a Work Unit's changed
lines. Private: it is never published to npm.

Mutation testing changes a line of source (flips a condition, empties a block, swaps an operator) and runs the tests.
A mutant that no test notices is a Surviving Mutant: the test suite runs that line without checking what it does.
Here it is **input to the review, not a check**: there is no score threshold, nothing in `ci.yml` or the pre-push hook
runs it, and its results live in the pull request description, never in the repository. The decision and its reasons
are [ADR-0003](../../claude-plugins/docs/adr/0003-mutation-testing-is-review-input.md).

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
  executed", and an `error` would hide the strongest signal there is. With it, such a file's mutants come out as
  Surviving Mutants (Stryker, finding no coverage data for a file no test loads, runs every test against each one, so
  they read `Survived` rather than ` (no coverage)`). Mutants are still run only against the tests that cover them.

Stryker copies the workspace into a gitignored `.stryker-tmp/` inside it and removes it when the run ends; a killed run
can leave it behind. The JSON report it reads (`reports/mutation/mutation.json`) is deleted too.

## The output contract

Stryker's own output may come first. Standard output always ends with this block, which agents read:

```
Mutation testing: ran
Surviving Mutants: 2
M1 apps/website/src/lib/x.ts:12:9 ConditionalExpression → false
M2 apps/website/src/lib/x.ts:20:5 BlockStatement → {} (no coverage)
```

- A Surviving Mutant is every mutant Stryker reports as `Survived` or `NoCoverage` (suffix ` (no coverage)`).
- The ids `M1…` are numbered per run, in file and line order, across workspaces. The line is
  `<file>:<line>:<column> <mutator> → <replacement>`, the replacement being the mutated code, put on one line and cut
  to 60 characters.
- A run with no survivor prints `Surviving Mutants: 0`.
- Otherwise the block is a single line: `Mutation testing: skipped (<reason>)` or `Mutation testing: error (<reason>)`.
- The exit code is 0 when it ran (with or without survivors) or skipped, and 1 on error: Stryker crashed, a report is
  missing, git failed.

## What it holds

- `createStrykerConfig({ ignorePatterns, mutate, concurrency })`: the base options of every workspace's
  `stryker.config.mjs` (the Vitest runner, per-test coverage, the JSON and clear-text reporters, no TypeScript
  checker). `STRYKER_CONCURRENCY` overrides the 4 Vitest workers.
- `mutation-testing/class-name-ignorer`: a Stryker ignorer that skips every mutant inside a JSX `className`, where a
  surviving mutant says nothing about behaviour. Visible text, `aria-label`s and config values stay mutated.
- The runner behind the command: pure, unit-tested functions (diff hunks to line ranges, path to workspace,
  `--mutate` arguments, `mutation.json` to Surviving Mutants and the output block) and a thin shell that spawns git,
  Turborepo and Stryker.
