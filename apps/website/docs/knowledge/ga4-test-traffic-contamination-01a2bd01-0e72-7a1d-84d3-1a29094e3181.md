---
schemaVersion: 1
id: 01a2bd01-0e72-7a1d-84d3-1a29094e3181
title: ga4-test-traffic-contamination
summary: Root-cause class for "GA4 / /blog/stats / Analytics Archive count non-people" bugs — three layers (collection gate, e2e network isolation, report filters) plus the append-only archive that freezes contamination
type: diagnosis
status: active
topics:
  - e2e
  - ga4
applies-to: []
origin:
  agent: chicio-labs-sdlc-bug-investigator
  harness: claude-code
relations: []
sources: []
---

Diagnosed 2026-12-07 (fix/ga-test-traffic): the production GA4 property counted localhost (Playwright on GitHub
runners, `search.spec.ts` beforeEach accepts consent on /blog with Google hosts unrouted) and `*.vercel.app` previews
as people. ~3,700 localhost sessions vs ~1,400 real since the June 2026 consent gate.

Any "the stats count something that is not a person" bug has to be checked on ALL of these layers; fixing one leaves
the others leaking:

- **Client collection**: `TrackingOptIn` (features/tracking/tracking-optin) renders `<GoogleAnalytics gaId=...>` with a
  hard-coded id once consent is accepted, with no host/env gate. `trackWith` (`sendGAEvent`) only pushes to dataLayer;
  it is harmless without the script (it console.warns).
- **Server collection**: `lib/tracking/measurement-protocol.ts` gates on `VERCEL_ENV === "production"` only since #897
  (2026-12-06). Before that, any env holding `GOOGLE_ANALYTICS_API_SECRET` (`.env.development` does) sent events with a
  hard-coded `https://www.` page_location, so that old dev noise carries hostName www and no hostName filter removes it.
- **e2e isolation**: `e2e/fixtures.ts` overrides `context` only for `/_next/image`. Page routes win over context routes,
  so a context-level block of Google hosts does not break `consent.spec`'s page-level gtag mock.
- **Report side**: `/blog/stats` (lib/blog-stats/analytics.ts) queries GA4 live, so a hostName filter fixes history
  retroactively. The Analytics Archive does NOT: committed `YYYY-MM.json` are raw GA4 answers without hostName;
  `writeMonthArchive` refuses to overwrite, and the only sanctioned redo is deleting the file in a commit and rerunning.
  A fix that changes the archive specs must land before the next 4th-of-month run or that month is frozen dirty.

**Why:** the GA4 property means "the production site's audience" but only the server sender encoded that.
**How to apply:** for any traffic-measurement bug, enumerate collectors (client tag, MP sender) × hosts (prod, apex,
previews, localhost dev, e2e build) × consumers (/blog/stats live reports, archive) before concluding. Related:
[[shallow-clone-history]].
