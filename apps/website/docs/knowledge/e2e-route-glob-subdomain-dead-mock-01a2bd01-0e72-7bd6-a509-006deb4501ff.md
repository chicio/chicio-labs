---
schemaVersion: 1
id: 01a2bd01-0e72-7bd6-a509-006deb4501ff
title: e2e-route-glob-subdomain-dead-mock
summary: A Playwright route glob like `**/googletagmanager.com/**` never matches `https://www.googletagmanager.com/...`; when the spec asserts on page.on("request") the dead mock is invisible and the real third-party script loads
type: pitfall
status: active
topics:
  - playwright
  - e2e
applies-to: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

Rule: for every `page.route`/`context.route` glob a new spec adds for a third-party host, prove it matches the real
URL with Playwright's own `globToRegexPattern` (copy the function out of
`node_modules/playwright-core/lib/coreBundle.js` into a scratchpad script; it is not exported). In Playwright 1.65
`**/` compiles to `(.*/)`, so `**/host.com/**` requires a `/` right before `host.com` and misses every subdomain
(`www.`, `region1.`). `**/*host.com/**` or `https://www.host.com/**` match.

**Why:** WU2 of traffic-measurement-fixes (consent.spec.ts) "route-mocked" GA with `**/googletagmanager.com/**`
while `@next/third-parties` loads `https://www.googletagmanager.com/gtag/js?id=G-B992TEM300`. Its assertions counted
`page.on("request")` events, which fire whether or not a route matched, so the spec stayed green while the real gtag.js
loaded in CI and could send hits to the production GA4 property. Same-origin globs (`**/_vercel/insights/script.js`)
matched fine, which made the claim look verified.

**How to apply:** check the real URL in the library source (grep the package dist for the host), run the probe, and
ask for assertions that count route-handler hits rather than raw request events, so a dead mock turns the spec red.
Related: [[e2e-selector-must-be-feature-unique]], [[prove-e2e-guard-non-vacuous-with-control-page]].
