---
schemaVersion: 1
id: 01a2bd01-0e72-74b3-a61c-57afa2fbd1f9
title: silent-drop-endpoint-real-chain-probe
summary: an always-204 / silent-drop endpoint (e.g. /api/page-view) has every check mocked in its route test and the endpoint mocked in e2e, so nothing proves a real browser request survives the real chain; probe it port-free with a scratchpad vitest config rooted at apps/website
type: pitfall
status: active
topics:
  - vitest
  - e2e
applies-to: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

When a route answers the same status whatever happens (`/api/page-view` always 204, drops silently), a seam
mismatch (client path format vs the server's allow-list, header names, content-type prefix) turns the whole feature
into a silent no-op that every gate shows green: the route test mocks each check, the e2e `page.route`-fulfils the
endpoint, and the allow-list test mocks its data source.

**Why:** in the Anonymous Page Views integration review the only proof that `usePathname()` values match the
sitemap-derived allow-list, and that real browser beacon headers pass the origin/content-type/isbot checks, came
from a probe; no committed test covered the real chain.

**How to apply:**
- Probe without copying src: scratchpad dir with `node_modules` symlinked to the worktree root's, a
  `vitest.config.mts` with `root: <worktree>/apps/website`, `resolve.alias["@"] = <root>/src`,
  `test.dir = <scratchpad>`, `cacheDir` in the scratchpad; run `npx vitest run --config <that file>` from
  apps/website. Mock only the network hops (`after`, the limiter, the sender).
- Feed the allow-list from the build's own output (`.next/server/app/sitemap.xml.body` `<loc>`s, "" means `/`) and
  check for percent-encodable chars or trailing slashes the client would send differently.
- Send real browser headers (Origin, `text/plain;charset=UTF-8`, `sec-fetch-site: same-origin`, several real UAs
  through isbot).
- A new `process.env.X` read in server code: grep `.next/server/chunks` to prove it stays a runtime read, not
  inlined at build (turbo strips undeclared vars at build time).

Related: [[verify-mutation-claims-in-a-shadow-src-tree]], [[waituntil-promise-must-cover-the-send]].
