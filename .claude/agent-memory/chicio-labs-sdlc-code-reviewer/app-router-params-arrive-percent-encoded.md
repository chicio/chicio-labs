---
name: app-router-params-arrive-percent-encoded
description: in Next 16 App Router pages, dynamic params reach the page still percent-encoded, so a route param echoed into a JsonLd JSON.stringify is not a </script> breakout from a browser URL; probe before calling it XSS
metadata:
  type: reference
---

`JsonLd` (`components/features/seo/jsond-ld`) serializes with a bare `JSON.stringify` inside `dangerouslySetInnerHTML`,
without the `<` to `<` escaping Next's JSON-LD guide recommends, and `/blog/tag/[tag]` has no `dynamicParams =
false`, so any tag renders on demand with the param echoed into the JSON-LD.

Probed on Next 16.4.6 (2026-12-05) with `next start -p <free port>` over the gate-runner's `.next`:
`/blog/tag/zz%3C%2Fscript%3E%3Cscript%3Ealert(1)%3C%2Fscript%3E` returned 200 and the JSON-LD held the literal
`zz%3C%2Fscript%3E...`, still encoded. Browsers percent-encode `<`, `>` and `"` in paths, so it is not exploitable today.
The router's `getRouteMatcher` does call `decodeURIComponent`, but that is not what reaches the page's `params`, so
reading Next's source alone gives the wrong answer.

**How to apply:** report the missing escaping as non-blocking hardening, not as XSS, unless a new code path decodes
the param (`decodeURIComponent(tag)`) before it reaches the JSON-LD; in that case re-probe, because it becomes
blocking. Kill the probe server afterwards (`lsof -nP -iTCP:<port> -sTCP:LISTEN -t`). Related:
[[e2e-reuse-existing-server-stale-app]].
