---
schemaVersion: 1
id: 01a2bd01-0e72-70ee-a801-785fdf683cbb
title: build-cache-off-in-vitest-timing
summary: lib/build/build-cache.ts `cached` is a no-op unless NODE_ENV is production, so timing content-derived work (buildSitemap, posts.list) in vitest overstates it ~30x; stub NODE_ENV before a dynamic import
type: pitfall
status: active
topics:
  - vitest
applies-to: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

Rule: before reporting that request-time work over `src/content` is too slow for a serverless function, measure it
with the production cache on. `apps/website/src/lib/build/build-cache.ts` reads `process.env.NODE_ENV === "production"`
at module load and otherwise calls the factory every time, so in vitest (`NODE_ENV=test`) every `posts.list()` re-reads
and re-parses every MDX file and aggregate builders go quadratic.

**Why:** in anonymous-page-views WU1, `buildSitemap()` (705 paths) took ~10 s in a plain vitest probe, which looked
like a cold-start disaster for `/api/page-view`. With `vi.stubEnv("NODE_ENV", "production")` set before a dynamic
`await import(...)`, the first build took ~340 ms and the second 7 ms, which is fine for a once-per-instance set.

**How to apply:** in a shadow-tree probe ([[verify-mutation-claims-in-a-shadow-src-tree]]), symlink `src/content`,
`cd` into the shadow `apps/website`, stub NODE_ENV first, import the module dynamically, and give the test a long
timeout. The same probe can check a path set against `usePathname` output (percent-encoding, trailing slashes).
