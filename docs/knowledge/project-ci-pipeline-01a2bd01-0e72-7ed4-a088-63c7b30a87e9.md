---
schemaVersion: 1
id: 01a2bd01-0e72-7ed4-a088-63c7b30a87e9
title: project-ci-pipeline
summary: GitHub Actions CI pipeline architecture — eight parallel gate jobs, then build, then e2e
type: implementation
status: active
topics:
  - e2e
  - git
appliesTo: []
origin:
  agent: chicio-labs-sdlc-implementer
  harness: claude-code
relations: []
sources:
  - type: file
    reference: .github/workflows/ci.yml
---

CI workflow lives at `.github/workflows/ci.yml` (renamed from `build.yml` on 2026-06-05; workflow name changed from `Build` to `CI`).
Pushes to all branches and manual dispatches trigger CI. A newer run on the same ref cancels the previous run.

## Job topology

Eight jobs run in parallel on Ubuntu. Build requires all eight, and Playwright E2E requires Build.

- `lint`, `knip`, `validate-architecture` and `typecheck` run their corresponding Turbo tasks.
- `format` runs Prettier, checks generated files, runs the Agent Tooling Node tests and validates Knowledge Notes.
- `test` runs Vitest coverage gates. Look in the Format logs for Agent Tooling test failures.
- `verify-packages` checks the published packages.
- `plugins` validates the Claude Code marketplace and plugins and runs plugin and workflow tests.

Keep independent gates parallel to surface failures before paying for the Website prebuild and compile.
The Turbo remote cache setup tolerates authorization failures. Check the task logs for cache hits.
When investigating a skipped build, inspect all eight prerequisites in the same run.
