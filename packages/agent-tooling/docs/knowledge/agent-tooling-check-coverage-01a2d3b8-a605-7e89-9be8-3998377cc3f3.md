---
schemaVersion: 1
id: 01a2d3b8-a605-7e89-9be8-3998377cc3f3
title: agent-tooling-check-coverage
summary: Root lint and knip never check packages/agent-tooling, validate-architecture covers only its src, and its tests run in CI's format job, not the test job; which checks give real evidence for a change there
type: pitfall
status: active
topics:
  - typecheck
  - lint
  - knip
  - ci
appliesTo:
  - root
origin:
  harness: claude-code
createdAt: 2027-01-02
lastVerifiedAt: 2027-01-02
relations:
  - type: related-to
    target: 01a2bd01-0e72-7d83-9ff0-d402d579b9fb
sources:
  - type: file
    reference: packages/agent-tooling/package.json
  - type: file
    reference: packages/agent-tooling/tsconfig.json
  - type: file
    reference: .github/workflows/ci.yml
  - type: file
    reference: turbo.json
  - type: file
    reference: .husky/pre-push
---

The root checks are `turbo run <task>`, and Turborepo silently skips a workspace that has no script for the task. A
green root check is therefore no evidence about `packages/agent-tooling` unless the workspace defines that script.

| Check | Covers agent-tooling? |
|---|---|
| `lint` | No, there is no script. The task total in the log also counts the `^build` dependencies, so it is not the number of workspaces linted |
| `knip` | No, only the Website has a script |
| `validate-architecture` | `src/` only, never `tests/` |
| `typecheck` | `src/` and `tests/` (TypeScript files) |
| `test:run` | Yes, through `node --test`, not Vitest |
| `test:coverage` | No, there is no script, so there is no coverage floor either |
| `format:check` | Yes, it runs Prettier from the root, except for the paths in `.prettierignore` |
| `test:mutation` | No, it covers only the four Vitest workspaces and reports skipped |

**In CI**, the `test` job runs `test:coverage`, so it never runs these tests. The `format` job does, with
`npm run agents:test`, next to `agents:check` and the Knowledge Note validation. A red Format job can therefore be a
failing test. Locally, the pre-push hook runs them through `test:run`.

**Test discovery** is the glob `tests/*/*.test.ts`. A `*.test.ts` file exactly one folder below `tests/` runs with no
configuration change. A file directly in `tests/`, one nested deeper, or a `.test.mjs` file is ignored without any
warning, so check that a new test's name appears in the output.

**Potential stale cache entry.** A dry run confirmed the input gap. No stale pass was observed. Some of these tests read files outside the workspace, such as the
generated skills in `ai-plugins/`, but the inputs Turborepo hashes for `agent-tooling#test:run` are all inside it. After
changing only such a file, run `npm run agents:test`, which does not go through Turborepo.

**How to apply:** for a change here, rely on `agents:test`, `typecheck` and `format:check`, plus `agents:check` for
generated files. Do not quote green lint or knip as evidence. No tool measures test strength here, so a reviewer who
doubts a test should break the code by hand in a scratch copy and see whether the test fails.
