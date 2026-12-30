---
schemaVersion: 1
id: 01a2bd01-0e72-7bd4-935f-1bffcfa095ef
title: stryker-sandbox-cwd-vs-fixed-depth
summary: In Stryker's .stryker-tmp sandbox process.cwd() IS the workspace copy, so cwd-relative reads work unless ignorePatterns drops the file; only fixed-depth climbs (../../..) break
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

Stryker runs each workspace's tests with `cwd` set to its sandbox copy (`<workspace>/.stryker-tmp/sandbox-*/`).
Verified in `@stryker-mutator/core` 10.1.1: `utils/temporary-directory.js` makes the dir with
`mkdtemp(<tempDirName>/sandbox-)`, and `child-proxy/child-process-proxy-worker.js` calls `process.chdir(workingDir)`
before building the test runner.

So a test reading `path.join(process.cwd(), "docs/analytics")` keeps working, as long as that file is NOT in the
workspace's `ignorePatterns` (that is why the website config keeps `docs/analytics/*.json`, `src/content/**/*.mdx`,
`archived-comments.json` and `public/`). What breaks is a path that climbs out of the workspace by a fixed depth:
the copy sits two folders down, so `path.resolve(import.meta.dirname, "../../..")` in
`packages/labs-catalog/src/catalog.test.ts` (meant to reach the repository root from `src/`) lands on the REAL
workspace folder that holds `.stryker-tmp/`, not on the root. `findRepoRoot()` in `apps/labs-hub/src/lib/repo.ts`
starts from `process.cwd()` and walks up to the `package.json` with `workspaces`, which escapes the sandbox correctly
(the copy's and the real workspace's `package.json` have no `workspaces`).

**Why:** a WU3 docs round (2026-12-08) wrote "a test that locates files by process.cwd() ... breaks inside the copy",
contradicting both the plan's verified facts and its own remedy (which starts at process.cwd()). The fix then echoed
an imprecision from this memory ("lands on the workspace inside the copy"); say "the real workspace folder".

**How to apply:** when reviewing a Stryker `ignorePatterns` change, grep the workspace's tests and `src/lib` for
`process.cwd()` reads and check none lands in an ignored path; when reviewing docs about the sandbox, demand the two
real traps (fixed-depth climb, ignored file) rather than "cwd breaks". See [[verify-mutation-claims-in-a-shadow-src-tree]].
