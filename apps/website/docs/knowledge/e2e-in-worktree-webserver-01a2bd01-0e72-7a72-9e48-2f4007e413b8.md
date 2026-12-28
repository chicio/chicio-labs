---
schemaVersion: 1
id: 01a2bd01-0e72-7a72-9e48-2f4007e413b8
title: e2e-in-worktree-webserver
summary: Running test:e2e inside an isolated SDLC worktree can fail on webServer startup (EADDRINUSE / stale .next / prebuild rmSync ENOTEMPTY) — not a diff regression
type: pitfall
status: active
topics:
  - e2e
applies-to: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations:
  - type: related-to
    target: 01a2bd01-0e72-7429-9197-7a0f538e5822
sources: []
---

`npm run test:e2e` inside a pipeline worktree (`.claude/worktrees/<branch>`) may fail before any test runs, with
webServer errors that are environmental, NOT diff regressions:
- `EADDRINUSE :::3000` — a leftover server from a prior run.
- `ENOENT .next/required-server-files.json` — playwright's `next start` raced an incomplete build.
- `ENOTEMPTY rm apps/website/public/media/content` — prebuild's `copy-content-media` rmSync flakes on macOS.

**Why:** playwright.config webServer runs `npm run build && npm run start` with `reuseExistingServer: !CI`; the
build's prebuild step and port binding are fragile when a worktree shares the machine with other node processes.

**How to apply:** before calling the e2e result a failure, do the deterministic recovery: `lsof -ti :3000 | xargs
kill -9`, `rm -rf apps/website/public/media/content`, `npm run build` manually, then start `npm run start` in the background and
let playwright reuse it (reuseExistingServer is true locally). Only a genuine per-test assertion failure is a
blocking finding. Related: [[e2e-launch-timeout-flake]].
