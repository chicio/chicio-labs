---
schemaVersion: 1
id: 01a2bd01-0e72-74b6-8678-cf4be21d3f54
title: utc-tests-pass-under-ci-utc
summary: '"uses UTC at a month edge" tests with `...Z` instants only kill a getMonth()-instead-of-getUTCMonth() mutant when the machine TZ is not UTC; CI runners are UTC, so the guard is red only on a laptop'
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

A test that pins UTC behaviour with instants like `new Date("2026-12-31T23:59:59Z")` and `"2026-12-01T00:00:00Z"` is
real red-green only where the process TZ is not UTC: in Europe/Rome the first kills a local-getter mutant, in a US
zone the second does. GitHub's ubuntu runners run in UTC, where `getMonth()` and `getUTCMonth()` agree, so the mutant
survives CI and is caught only when someone runs the suite on a laptop.

**Why:** seen in the Analytics Archive month planner (`lastFinishedMonth`, 2026-12). A local-getter mutant replayed
in node: killed under `TZ=Europe/Rome` and `TZ=America/Los_Angeles`, survives under `TZ=UTC`, so CI never proves the
UTC claim.

**How to apply:** for date-edge tests, run the file once with `TZ=Pacific/Kiritimati` (UTC+14) and once with
`TZ=Pacific/Pago_Pago` (UTC-11); if the UTC claim matters, ask for the test to set `process.env.TZ` or for the edge
instants to straddle both directions. Usually non-blocking. Related: [[ga4-raw-data-archive-traps]].
