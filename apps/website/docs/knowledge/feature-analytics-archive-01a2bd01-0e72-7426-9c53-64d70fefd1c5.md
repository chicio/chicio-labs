---
schemaVersion: 1
id: 01a2bd01-0e72-7426-9c53-64d70fefd1c5
title: feature_analytics_archive
summary: Analytics Archive job (GA4 months saved to apps/website/docs/analytics), module layout and gotchas (2026-12-05)
type: implementation
status: active
topics:
  - ga4
applies-to: []
origin:
  agent: chicio-labs-sdlc-implementer
  harness: claude-code
relations: []
sources: []
---

Analytics Archive: `apps/website/src/lib/analytics-archive/` (archive-months, -reports, -month, -files, -runner, -config + thin entry `analytics-archive.ts`, coverage-excluded), types in `types/content/analytics-archive.ts`, data in `apps/website/docs/analytics/YYYY-MM.json`, workflow `.github/workflows/analytics-archive.yml` (4th of month, commits to main, then `gh workflow run ci.yml`).

**Why:** GA4 can be shut down like UA was; D1 save-only, /blog/stats still reads GA4 live.

**How to apply:**
- The runner takes an injected `RunReport` function (not the Google client), so tests never mock the SDK.
- Rows are `[dims, metrics]` tuples sorted by dims; a custom serializer puts one row per line. Files are prettier-ignored (`.prettierignore`).
- Local backfill: `npx tsx --env-file=<main checkout>/apps/website/.env.development src/lib/analytics-archive/analytics-archive.ts` from apps/website (worktrees have no .env). The npm script has no `--env-file` on purpose (CI has none; node errors on a missing env file).
- The Glossary Term Check hook blocks Write/Edit containing Avoid words ("Page", "user agent") even in docs: reword.
- BSD sed and compound commands with `cd` + git are refused in the worktree sandbox: use Edit/Write and plain separate commands.
- Follow-up 2026-12-05: `pages` is pagePath x contentType, `pageAgentFetches` added; pagePath cleaned (query/fragment, literal or %3F/%23) and merged in `archive-page-paths.ts` (compareRows lives in `archive-rows.ts`); a month is finished only from the 4th UTC (3-day settle shift in `lastFinishedMonth`); writeMonthArchive parses its own text before writing. Full backfill is ~11 s/month (51 months ~ 9 min): run it in the background.
- Setting `process.env.TZ` inside a vitest test does change Date's local zone (guard it with a local-vs-UTC day assertion).
