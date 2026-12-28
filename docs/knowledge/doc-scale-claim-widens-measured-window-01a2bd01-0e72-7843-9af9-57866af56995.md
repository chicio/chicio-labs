---
schemaVersion: 1
id: 01a2bd01-0e72-7843-9af9-57866af56995
title: doc-scale-claim-widens-measured-window
summary: "docs quoting a measured scale attach a qualifier observed in a narrow window (\"since November: all /blog, one view per session\") to a whole-year figure that contradicts it; diff every qualifier against the exploration's numbers, and date-check any \"when X began\" cause the fix adds"
type: pitfall
status: active
topics: []
applies-to: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

When a README or rule quotes measured traffic figures from the exploration report, check each qualifier word against
the report's own numbers and the window it was measured over. The failure seen: the Analytics Archive README said
"in 2026 GA4 saw about 3,860 sessions on localhost … most of it on `/blog`, one view per session", but the
exploration measured 2026 localhost at 3,865 sessions / 8,434 views (2.2 per session); "all /blog, one view per
session" was observed only since November.

**The fix round adds a cause.** Round 2 of the same finding: the numbers were corrected, but the fix explained the
window with "since November 2026, when the end-to-end runs began accepting cookies on `/blog`". False: `search.spec.ts`
has accepted on `/blog` in its `beforeEach` since #401 (2026-06-28), and the archive's own `pages` rows show `/blog`
non-markdown views 60 (2026-05) → 308 (06) → 1,208 (07). The clause came from the round-1 direction's speculative
parenthetical "(the e2e runs)". Write directions without guessed causes, and date-check any "when X began/changed"
clause a fix introduces: `gh api "repos/chicio/chicio-labs/commits?path=<path>"` (the clone is shallow) plus a
per-month scan of the committed `apps/website/docs/analytics/YYYY-MM.json`.

**Why:** the doc is the durable guide for de-contaminating old archive months; a wrong ratio makes a reader estimate
views from sessions and under-subtract by half, and a wrong start date makes them treat contaminated months as clean.
No gate checks prose against data.

**How to apply:** for any doc paragraph citing measured scale, open the exploration report, find the source line of
each number and qualifier, and check the window (year vs "since <month>") and the ratio (views vs sessions) match;
then verify every explanatory date against git history and the archived data.
Related: [[hand-written-meta-copy-overclaims]], [[fact-sheet-drift-intent-and-authorship]],
[[ga4-raw-data-archive-traps]].
