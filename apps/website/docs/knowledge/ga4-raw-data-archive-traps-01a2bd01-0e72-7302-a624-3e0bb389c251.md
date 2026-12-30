---
schemaVersion: 1
id: 01a2bd01-0e72-7302-a624-3e0bb389c251
title: ga4-raw-data-archive-traps
summary: committing raw GA4 Data API rows (Analytics Archive) — pagePath hides query strings as %3F/%23 so a `?` grep is a false-green, sessions split by an event dimension overcount ~3.5x, and an append-only "finished month" can be frozen before GA4 settles
type: pitfall
status: active
topics:
  - ga4
applies-to: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations:
  - type: related-to
    target: 01a2bd01-0e72-7426-9c53-64d70fefd1c5
sources: []
---

Three traps when a diff persists GA4 answers verbatim (today `apps/website/src/lib/analytics-archive/` writing
`apps/website/docs/analytics/YYYY-MM.json`, a public repo):

1. **Query strings survive inside `pagePath`, percent-encoded.** GA4's `pagePath` drops a real query string, but a
   shared link whose `?`/`#` was already encoded arrives as `/post/%3Ffbclid=...`, `%3F_x_tr_sl=...`,
   `%23comment-123`. An implementer's "grepped for `?` and `@`, found none" is literally true and proves nothing
   (2022-09..2026-11: 146 such rows, ~2%). Scan for `%3F|%23` and classify (fbclid, utm, translate, branch referrers);
   surface it to the owner when the plan claims "no personal data".
2. **`sessions` with an event-scoped dimension is per event row.** A `date x eventName` report counts a session in
   every event row it fired, so summing the rows gives ~3.5x the month's `sessions`; only the `session_start` rows
   add up to the total. Check that the archive's README warns about it before it says sessions "add up".
3. **Append-only + "last finished month (UTC)" + `workflow_dispatch` = a month frozen before GA4 settles.** GA4
   revises the last day or two and Measurement Protocol accepts events 72h late; a scheduled run on the 4th is safe,
   a manual dispatch on the 1st-3rd archives an incomplete month forever. Ask for a settle margin or README warning.

**Why:** all three surfaced in the Analytics Archive Integration Review (2026-12); none is visible to lint, typecheck,
knip or the mocked-runReport tests, and the archive is never rewritten.

**How to apply:** for any diff that saves GA4 output, re-read the committed data itself (sum `pages`/`daily` against
`totals`, scan `pagePath`), not only the code. Related: [[ga4-reader-not-set-and-contract-literals]],
[[utc-tests-pass-under-ci-utc]].
