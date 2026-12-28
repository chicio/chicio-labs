---
schemaVersion: 1
id: 01a2bd01-0e72-7111-88ad-14ae7bf612da
title: anonymous-page-views
summary: "Anonymous Page Views (WU1, 2026-12-05): client tracker state machine, /api/page-view check chain, Playwright cannot see unload beacons"
type: implementation
status: active
topics:
  - playwright
applies-to: []
origin:
  agent: chicio-labs-sdlc-implementer
  harness: claude-code
relations: []
sources: []
---

Anonymous Page Views count people who did not accept cookies: `features/tracking/anonymous-page-views` (render-null) drives
`lib/tracking/page-view-tracker.ts` (pure state machine: `navigate`/`choose`/`leave`, sent flag per pathname) and
`send-page-view.ts` (sendBeacon, keepalive fetch fallback). `POST /api/page-view` always 204, work in `after()`, checks in
`lib/tracking/page-view-request.ts`, `countable-page-path.ts` (sitemap + /chat), limiter `lib/page-view-limit/`.

**Why/gotchas:**
- Playwright cannot observe a beacon sent while the document unloads (neither `page.route` nor `page.on("request")`);
  the e2e records `navigator.sendBeacon` calls in localStorage via `addInitScript` for the full-page-load case.
- Sitemap builder moved to `lib/sitemap/sitemap-urls.ts` (lib cannot import app); `app/sitemap.ts` is a thin wrapper.
- Both Measurement Protocol senders are gated on `VERCEL_ENV === "production"` (tests must `vi.stubEnv("VERCEL_ENV","production")`).
- In a fresh worktree `npx turbo run build --filter=matrix-design-system` is needed before jsdom tests that import the package.
- Worktree sessions refuse compound Bash (cd + heredoc/python); use Write/Edit and separate calls.

## Integration-review fixes (2026-12-05)
- Limiter TTL is self-healing: `setExpirationIfNoneFor` (`redis.expire(key, s, "NX")`, supported by @upstash/redis 1.41) is called on every view; never pushes the window forward.
- GA param names `page_location`/`page_title` live in `types/configuration/google-analytics-params.ts`, shared by both senders; the Anonymous Page View carries only those two plus `content_type` (no `engagement_time_msec`).
- Real-chain route test (`route.integration.test.ts`) must `vi.stubEnv("NODE_ENV","production")` inside `vi.hoisted` or the real sitemap build exceeds the 5 s timeout (build cache is a no-op outside production).
