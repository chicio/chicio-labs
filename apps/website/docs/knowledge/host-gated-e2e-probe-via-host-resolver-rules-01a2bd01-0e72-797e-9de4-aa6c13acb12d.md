---
schemaVersion: 1
id: 01a2bd01-0e72-797e-9de4-aa6c13acb12d
title: host-gated-e2e-probe-via-host-resolver-rules
summary: prove a negative e2e assertion on a hostname-gated client feature (GA only on www) non-vacuous by serving the existing .next under the production host name via Chromium --host-resolver-rules, no source mutation
type: pitfall
status: active
topics:
  - e2e
applies-to: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

When a client feature is gated on `window.location.hostname` (e.g. `TrackingOptIn` loads Google Analytics only on
`www.fabrizioduroni.it`/apex), an e2e like "never loads X on a test host" is only meaningful if it would fail when X
does load. You can prove that without touching source or rebuilding:

- `npx next start -p <free port>` over the worktree's existing HEAD `.next` (check `.next/BUILD_ID` mtime > HEAD commit).
- A one-line scratchpad config (`printf '%s\n' 'module.exports = {...}' > probe.config.cjs`; the harness refuses
  heredocs) with `testDir` = the real `apps/website/e2e`, `grep` on the test title, `repeatEach`, and
  `use.launchOptions.args: ["--host-resolver-rules=MAP www.fabrizioduroni.it 127.0.0.1"]`.
- Run once with `baseURL: http://localhost:<port>` (control, must pass) and once with
  `baseURL: http://www.fabrizioduroni.it:<port>` (gate open, must fail every repetition). `hostname` excludes the
  port, so the gate sees the real production host.

**Why:** a turned-around consent.spec test was committed together with its fix (never red), and its
`waitForLoadState("networkidle")` resolves instantly if the document already went idle, so vacuity was plausible.
The probe failed 6/6 with the gate open, settling it in ~1 minute.

**How to apply:** any review of a host-, origin- or domain-gated client behavior (analytics, feature flags by host,
canonical redirects). Kill the server afterwards (`lsof -tiTCP:<port> -sTCP:LISTEN`). Integration Review only; never
bind a port in a Unit Review. Related: [[prove-e2e-guard-non-vacuous-with-control-page]],
[[e2e-reuse-existing-server-stale-app]].
