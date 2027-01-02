---
always: true
---

# Testing Conventions

## Stack

| Layer | Tool | Purpose |
|---|---|---|
| Unit | Vitest (node project) | Pure lib functions — business logic, security, utilities |
| Component | Vitest (jsdom project) + React Testing Library | Design system components — render, interaction, accessibility |
| E2E | Playwright | Full-page flows with real production build + mocked external APIs |
| Live QA | agent-browser (local only) | Agent-driven a11y tree + click-through smoke walks |
| Test strength | StrykerJS (`@stryker-mutator/core` + `vitest-runner`, local and in the pipeline) | Mutation testing of the changed lines: input to a review, not a check |

Coverage: v8 provider, text + json-summary reporters. **Threshold ratchet is active** — thresholds are set in `apps/website/vitest.config.ts` and the CI `test` job gates on them. The floor is the measured baseline over `apps/website/src/lib/**`, `packages/matrix-design-system/src/**` and the page-level
templates, site palette and shared site hooks that moved out of the design system (Matrix CG effects excluded —
they are canvas-only and cannot run in jsdom). See `coverage.include` in `apps/website/vitest.config.ts` for the exact scope. Each workspace has its own floor, measured after the design system was extracted:

| Workspace | statements | branches | functions | lines |
|---|---|---|---|---|
| `packages/matrix-design-system` | 94 | 83 | 91 | 95 |
| `apps/website` | 90 | 85 | 88 | 90 |
| `apps/labs-hub` | 95 | 90 | 95 | 95 |

The Labs Hub has a single node Vitest project over `apps/labs-hub/src/lib/**` (its own `vitest.config.ts`, `test:run` and
`test:coverage` scripts, so the CI `test` job and the pre-push hook cover it). Its tests include integration tests against
the real repository (the registry's completeness, every registered document rendering), which is why
`apps/labs-hub/turbo.json` hashes those documents into the test tasks' inputs. Its `.astro` templates have no component
tests and are not type-checked (`tsc --noEmit` covers the `.ts` only; `astro check` needs the TypeScript 6 API, see
ADR-0003): they are exercised by the Astro build in CI. It has no ESLint, knip or dependency-cruiser config.

The website's numbers dropped when the design system stopped carrying its average — the floors are
the measured baseline of each workspace, not the old combined figure. Raise the floor whenever tests improve coverage; never lower it.

## File Layout

Tests are co-located beside source files:

```
apps/website/src/lib/chat/
    guardrails.ts
    guardrails.test.ts        <- unit (node project)

packages/matrix-design-system/src/molecules/accordion/accordion/
    accordion.tsx
    accordion.test.tsx        <- component (jsdom project)
    use-accordion-store.ts

apps/website/e2e/
    fixtures.ts               <- the shared `test`/`expect` every spec imports
    homepage.spec.ts
    chat.spec.ts
    contact.spec.ts
```

## Vitest Projects

`apps/website/vitest.config.ts` defines two projects:

- **node** — `apps/website/src/lib/**/*.test.ts` — environment: node
- **jsdom** — `apps/website/src/components/**/*.test.tsx` and `apps/website/src/components/**/*.test.ts` — environment: jsdom, globals: true, setup: `apps/website/vitest.setup.ts`

The `@vitejs/plugin-react` v6 plugin is used via `react()` with no extra options. Note: v6 removed the `babel` and `presets` options from its `Options` interface; the `reactCompilerPreset` export is for use with `@rolldown/plugin-babel`, not for vitest.

**The React Compiler never runs in tests, in either workspace.** For the website it is a Next build-time optimization; for `packages/matrix-design-system` it runs in the package's own tsdown build (see its `tsdown.config.ts`), and vitest tests the package's `src/`, not `dist/`. Components that use hooks compile and render correctly in tests without it. The practical consequence: **the compiled output is only ever exercised by the website build and the Playwright suite** — a compiler-induced regression cannot be caught by a unit test, so run E2E when changing anything about the compiler configuration.

## Test Structure Conventions

- **One top-level `describe` per unit; nested `describe` per scenario.** Never leave multiple sibling top-level `describe` blocks in a file — wrap them in a single `describe` named for the unit under test (the module or primary function), with nested `describe` blocks per function or scenario. Name a `describe` for the thing it tests; no `atom`/`molecule`/`page` suffixes (e.g. `Button`, not `Button atom`).
- **Do not test a hook separately when its component is tested without mocking it.** A render test that does not mock the component's hooks already runs the store for real, so the store is covered through the UI. Add a direct `renderHook` test ONLY for store logic that no component can trigger through its rendered UI.

## What to Test at Each Layer

### Unit (lib/)

Security-sensitive and correctness-sensitive pure functions have the highest ROI:
- `apps/website/src/lib/chat/guardrails.ts` — injection pattern matching, LLM gate mocking, fail-open paths
- `apps/website/src/lib/rate-limit/rate-limit.ts` — throttle window, daily limit, counter increment, fail-open
- `apps/website/src/lib/consents/consents.ts` — read/write localStorage wrapper, event dispatch
- `apps/website/src/lib/seo/seo.ts` — metadata shape, structured data, date formatting, headline truncation
- `apps/website/src/lib/content/search-index-factory.ts` — index creation, search by field, ref correctness

### Component (RTL)

**Start in the design system** — it is self-contained and has no network or route dependencies. Seed atoms then molecules, then organisms only when cheap.

Each component gets a render + interaction test that drives it through the rendered UI **without mocking its hooks**. Because the component is thin and its store runs for real during the render, the store is covered through the component — do NOT add a separate `renderHook`/store test for it (see Test Structure Conventions). Reach for a direct `renderHook` test only for store logic unreachable through any component's UI.

Do NOT test `features/` or `content/` components without Next.js context — they require routing and server components. The design system is the correct starting point; climb outward only as context permits.

### E2E (Playwright)

Playwright runs against a **production build** (`next build && next start`). External APIs are ROUTE-MOCKED via `page.route()` — no real Groq, Upstash, or Resend calls, no secrets needed.

**Every spec imports `test` and `expect` from `apps/website/e2e/fixtures.ts`, never from `@playwright/test`.** The fixture overrides `context` — not `page` — to rewrite `/_next/image` requests to the source file they optimize. It must be the context: a page route leaves service-worker fetches alone, and `pwa.spec.ts` opts service workers back in. This is not cosmetic. `next start`'s image optimizer deadlocks a cache key for the rest of the process's life as soon as one client abandons a `/_next/image` request mid-flight: it reads the source through a mocked request that carries the real client socket, so `send`'s on-finished listener destroys the file stream when that socket closes, the mocked response never emits `finish`, and the response cache's pending promise for that key never settles — every later request for the same image joins it and hangs forever. Playwright abandons exactly those requests whenever a test ends while a page is still loading images. The next test to render them then has six hung requests in flight, which is Chrome's entire per-origin socket budget, so a clicked link's RSC payload is queued behind them and `toHaveURL` times out on a click that never navigated. That was the long-running "e2e fails randomly" flake, twice misdiagnosed; `fixtures.ts` carries the full write-up and the reproduction.

The same `context` override also answers Google's analytics hosts (`https://www.googletagmanager.com/**` and `https://*.google-analytics.com/**`) with an empty response, so no spec can produce Test Traffic: the suite runs against the production build on localhost, and a spec that accepts cookies would otherwise send a real page view to the production GA4 property. A page-level route takes precedence over a context route, so a spec that needs to observe the tag (`consent.spec.ts`) routes it at page level. `test-traffic.spec.ts` proves the fixture holds.

Committed specs:
1. `apps/website/e2e/homepage.spec.ts` — homepage loads, navigation exists, /blog and /about-me routes work
2. `apps/website/e2e/chat.spec.ts` — chat page loads, input visible, mocked stream response renders
3. `apps/website/e2e/contact.spec.ts` — form validation errors appear, mocked success shows confirmation

## Mutation Testing

Vitest says whether tests pass; mutation testing says whether they would notice a regression. StrykerJS makes small
deliberate changes (mutants) to the code and re-runs the tests: a mutant that leaves every test green is a **Surviving
Mutant**, evidence that a behaviour has no test that would catch it. It covers the four Vitest workspaces (`apps/website`,
`apps/labs-hub`, `packages/matrix-design-system`, `packages/labs-catalog`) and runs on the **changed lines** of a Work
Unit only, never on whole files or workspaces by default. The code lives in `packages/mutation-testing/` (the shared
Stryker config, the className ignorer and the runner); each workspace has a `stryker.config.mjs` of a few lines over it (the website's also raises `timeoutMS`).

**It is review input, not a check** (ADR-0003 (`packages/agent-tooling/docs/adr/0003-mutation-testing-is-review-input.md`)).
There is no mutation-score threshold, it is neither a Unit Check nor a Full Check, and it runs in neither `ci.yml` nor the
pre-push hook. A threshold would reward assertions written to kill mutants (pinned log strings, internal call counts):
a Vacuous Test, which the review exists to catch. Pull requests outside the pipeline are not mutation-tested.

### Commands

Run from the repository root; paths are repo-relative.

```bash
npm run test:mutation -- --changed <baseSha>
npm run test:mutation -- <path>[:<startLine>-<endLine>] [more paths...]
```

- `--changed <baseSha>` reads `git diff -U0 <baseSha>` (the base against the working tree, so uncommitted edits count),
  keeps the added or modified lines of `<workspace>/src/**/*.{ts,tsx}` in the four workspaces (never `*.test.*`,
  `*.spec.*`, `*.stories.tsx`, `*.d.ts` or `src/test-utils/**`) and mutates exactly those ranges. When nothing qualifies
  it does not start Stryker.
- The explicit form mutates the given files, or line ranges of them: this is the deliberate audit, and the way to re-run
  a disputed file.
- It does not fan out through Turborepo: it groups the targets by workspace, builds what each depends on, then runs
  Stryker inside each workspace. The cost is dominated by whole-suite runs: the website's dry run alone takes about
  85 seconds, and a mutant that no test loads (a static initialiser, a file outside every import graph) reruns the whole
  suite, about 2 minutes per wave of four. Budget minutes for the website, seconds for the small workspaces.
- **Exit code**: 0 when it ran (with or without Surviving Mutants) or skipped; 1 on error (Stryker crashed, a report is
  missing, git failed). A crash is reported as `error`, never as skipped.

Stryker's own output may precede it, but stdout **ends with this block**, which agents read:

```
Mutation testing: ran
Surviving Mutants: 2
M1 apps/website/src/lib/x.ts:12:9 ConditionalExpression → false
M2 apps/website/src/lib/x.ts:20:5 BlockStatement → {} (no coverage)
M3 apps/website/src/lib/x.ts:31:12 StringLiteral → "" (timeout)
```

The first line is `Mutation testing: ran`, or `skipped (<reason>)` or `error (<reason>)`; `Surviving Mutants: 0` follows a run
with none. A Surviving Mutant is every mutant Stryker reports `Survived` (no suffix), `NoCoverage` (suffixed
` (no coverage)`) or `Timeout` (suffixed ` (timeout)`), numbered `M1...` per run in file and line order; the replacement
is the mutated code, trimmed to 60 characters. Stryker counts a `Timeout` as detected, but a mutant that reruns the
whole suite can time out without any test noticing it, so the runner never lets one read as a clean report. A
` (timeout)` survivor is labelled like any other; one whose mutant makes the code loop forever (existing tests hang on
it, so no new test can be written) is labelled **killed**, with that reason and no new test.

### Labelling Surviving Mutants

The implementer runs it in Verify, after the Unit Checks, and labels every Surviving Mutant:

- **killed**: it wrote a new test that fails on the mutant, confirmed by re-running. The one exception is a
  ` (timeout)` survivor whose mutant makes the code loop forever: existing tests hang on it, it is killed with that
  reason and needs no new test.
- **equivalent**: an Equivalent Mutant, no observable behaviour changes, so no test could fail on it. Give the reason.
- **accepted**: the behaviour is not worth a test (a log message, say). Give the reason. Never on behaviour the Approved
  Plan specifies.

The labels and their reasons go in the pull request description. The code-reviewer rules on them: a Surviving Mutant
left unlabelled or accepted on behaviour the Approved Plan specifies, a false "equivalent" and a "killed" it can
disprove are blocking. The reviewer keeps its hand-made mutants too (swapping two components, reverting a call-site
literal in another file, a fixture that encodes the same wrong belief as the code), which Stryker's syntactic,
single-file mutators cannot produce.

### What is mutated

- **Never mutated**: JSX `className` values, whose survivors are noise. A className ignorer plugin skips anything
  inside a `className` attribute (string literals, template literals, conditionals in the expression). Visible text,
  `aria-label`s and config values such as a model id stay mutated.
- **No TypeScript checker.** It works (root TypeScript 6) but finds the same survivors in three times the wall time.
- **Nothing is written into the repository**: no report, no incremental file and no `// Stryker disable` comment.
- **A killed run can leave `.stryker-tmp/` behind.** Stryker copies the whole workspace into a gitignored
  `.stryker-tmp/` inside it (outside the repository module resolution breaks); it is removed after a normal run. Delete
  it by hand after a killed one. `reports/mutation/` is gitignored and ignored by ESLint and Prettier too.
- **Two traps inside the copy.** Stryker runs the tests with the working directory set to the copy of the workspace,
  so a read relative to `process.cwd()` and inside the workspace works unchanged.
    - A path that climbs OUT of the workspace by a fixed depth (`path.resolve(import.meta.dirname, "../../..")`)
      lands on the workspace inside the copy, not on the repository root: find the root by walking up to the
      `package.json` with `workspaces`, as `findRepoRoot()` in `apps/labs-hub/src/lib/repo.ts` does.
    - A file a test reads must stay in the copy: never add a path a test reads to the workspace's `ignorePatterns`.

## Loop Discipline

- **Bug fix** — strict red-green: write a failing test that reproduces the bug FIRST, then fix the code. Do not merge a fix without a test that would have caught it.
- **Feature** — tests required in the Verify phase. TDD is encouraged: author tests before or alongside implementation, not after.

## Local Commands

```bash
npm run test             # vitest watch (development)
npm run test:run         # vitest run once (CI-friendly)
npm run test:coverage    # vitest run --coverage (v8, prints text summary)
npm run test:e2e         # playwright test (builds prod first)
npm run test:e2e:ui      # playwright test --ui (interactive mode)
npm run typecheck        # tsc --noEmit over the single apps/website/tsconfig.json (src + tests + e2e + config)
npm run test:mutation -- --changed <baseSha>   # mutation-test the lines changed since <baseSha> (review input)
npm run test:mutation -- <path>[:<start>-<end>]  # mutation-test given files or line ranges
```

## Typecheck Coverage

There is a SINGLE `apps/website/tsconfig.json`, used by the editor, `next build`, and `npm run typecheck` alike. Its `types` include `vitest/globals` (so `describe`/`it`/`expect`/`vi` and the `@testing-library/jest-dom/vitest` matcher augmentation resolve in test files) and `next/image-types/global` (so `.png`/`.jpg` imports resolve in a clean CI checkout without a generated `next-env.d.ts`). The matcher augmentation is loaded at type level via `apps/website/vitest.setup.ts` (included in the program) and at runtime by the same file.

`npm run typecheck` (`tsc --noEmit`) is the authoritative type gate for the full repo, covering src + tests + e2e + config files. It exists because `next build` only type-checks files reachable from the build graph — orphan test files are never checked by it. Because the editor and the typecheck gate use the same config, what's green in CI is green in VS Code (no separate test-only tsconfig, no editor/CLI drift) — same *config*, but not the same *compiler*: the editor's `tsserver` resolves root TypeScript 6 (TS 7 ships none), while `apps/website/package.json` pins TS 7 for this gate. See the TypeScript paragraph in `AGENTS.md` for why that split exists and is deliberate.

## CI Shape

```
lint                  ┐
format                │
knip                  │
validate-architecture ├──> build ──> e2e
typecheck             │
test                  │
verify-packages       │
plugins               ┘
```

All eight jobs on the left run in parallel. Build requires all eight to pass.

- **format** runs Prettier, `agents:check`, `agents:test` and Knowledge validation.
- **plugins** validates the Claude Code marketplace and plugins and runs their applicable tests.
- **typecheck** job: `npm run typecheck` — covers `apps/website/src/**`, `**/*.test.*`, `apps/website/e2e/**`, and config files. Zero errors required.
- **test** job: `npm run test:coverage` — prints coverage summary and **gates on thresholds** (the per-workspace floors above). Coverage below the floor fails CI.
- **e2e** job: runs after build, Playwright browsers cached, report uploaded as artifact; no third-party secrets needed (externals are mocked)

## Pre-Push Hook (.husky/pre-push)

```
npm run format:check
npm run validate-architecture
npm run typecheck
npm run test:run
```

`format:check` runs first because it is the cheapest, and because a direct push to `main` skips PR CI: an unformatted
file pushed that way turns the Format job red on every branch built on `main`.

E2E is NOT in pre-push — the production build takes too long. Run `npm run test:e2e` manually before opening a PR that touches routing or API routes.

## Tooling Exemptions

ESLint and dependency-cruiser ignore test files entirely. knip does not — read its bullet carefully:

- **ESLint** (`apps/website/eslint.config.mjs`) — `**/*.test.ts`, `**/*.test.tsx`, `**/*.spec.ts`, `**/*.spec.tsx`, `apps/website/e2e/**`, `apps/website/vitest.config.ts`, `apps/website/vitest.setup.ts`, `apps/website/playwright.config.ts` in `ignores`
- **knip** (`apps/website/knip.json`) — there is **no `ignore` key**. Test files fall under `project` (`apps/website/src/**/*.{ts,tsx,mdx}`); `apps/website/e2e/**/*.ts` is both `entry` and `project`; `apps/website/src/test-utils/index.ts` is an `entry`. `ignoreExportsUsedInFile: true` is set. **Consequence**: because test files count as usage, a green `npm run knip` does NOT prove a deletion is complete when a leftover test still imports the deleted symbol, that import keeps the export looking "used". Grep for the deleted symbol separately before trusting a green knip run.
- **dependency-cruiser** (`apps/website/.dependency-cruiser.js`) — `\.(test|spec)\.(ts|tsx)$` in `options.exclude.path`

## Verification Checklist

When completing any change, run:

1. `npm run lint` — zero errors (CI enforces `--max-warnings 0`)
2. `npm run validate-architecture` — zero dependency-cruiser violations. Run after any structural/component change.
3. `npm run knip` — zero unused exports/dependencies
4. `npm run typecheck` — zero TypeScript errors across src, tests, e2e, and config files
5. `npm run test:run` — all Vitest tests green
6. `npm run build` — success
7. `npm run test:e2e` — all Playwright specs green (run when touching routing or API routes)
8. Manual browser check for UI/content changes
9. `npm run test:mutation -- --changed <baseSha>` — **not a gate**: it has no threshold and no pass or fail. Label every
   Surviving Mutant killed, equivalent or accepted, each with a reason (see Mutation Testing above).

## Agent-Browser Live QA (local only)

`agent-browser` is a native Rust CDP CLI from vercel-labs. It is a **local dev dependency** (`devDependencies`, and added to knip's `ignoreDependencies` since it is a CLI, never imported). It is NEVER invoked in CI — it exists only for the agent performing live smoke walks on a developer machine. Because it is local, invoke it with `npx agent-browser` (it is not installed globally).

### Install

```bash
# It is already declared as a devDependency, so a normal install pulls it in:
npm install

# One-time: download the Chrome-for-Testing browser binaries
npx agent-browser install
```

### Canonical smoke walkthrough

The following is the enforced QA pattern for agent-driven live checks. Run with the dev server (`npm run dev`) or a production build (`npm run build && npm start`) already running:

```bash
# 1. Open the homepage, then snapshot the interactive accessibility tree
npx agent-browser open http://localhost:3000
npx agent-browser snapshot -i

# 2. Navigate to the blog listing and verify it loads
npx agent-browser open http://localhost:3000/blog
npx agent-browser snapshot -i

# 3. Chat page
npx agent-browser open http://localhost:3000/chat
npx agent-browser snapshot -i

# 4. Contact page — verify form fields exist
npx agent-browser open http://localhost:3000/contact
npx agent-browser snapshot -i

# 5. About-me
npx agent-browser open http://localhost:3000/about-me
npx agent-browser snapshot -i

# When done, close the browser
npx agent-browser close
```

For each step: verify the a11y tree contains the expected landmark roles (`navigation`, `main`, `form` on contact). Flag any missing landmarks or broken aria attributes before claiming the page passes visual QA.
