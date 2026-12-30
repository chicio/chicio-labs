---
schemaVersion: 1
id: 01a2bd01-0e72-7884-9f94-a54195eb9825
title: os-reduced-motion-gate-untested-in-jsdom
summary: jsdom has no window.matchMedia and vitest.setup.ts stubs none, so `motionEnabled && !osReducedMotion` survives deleting the OS half unless a test stubs matchMedia; check when a gate moves between files
type: pitfall
status: active
topics:
  - vitest
applies-to: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

Rule: whenever a diff computes `animated = motionEnabled && !osReducedMotion` (or any `useReducedMotions`/
`getOsReducedMotion` gate) in a NEW place, grep that unit's tests for `matchMedia`. jsdom does not implement it,
`apps/website/vitest.setup.ts` does not stub it, and `getOsReducedMotion()` returns false without it, so every test
runs with the OS gate open. Stryker will not flag it: it mutates `&&` to `||` and `!x` to `x` (both killed by Motion
Preference tests) but never deletes the right operand.

Hand-made mutant to run in a shadow tree ([[verify-mutation-claims-in-a-shadow-src-tree]]): replace the line with
`const animated = motionEnabled;`. Seen on the Simulation Threshold rewrite (2026-12-10): the base's Threshold
component had an OS reduced-motion test; the rewrite moved the gate into two stores and dropped it, and the mutant in
both stores left the suite green.

**Why:** the plan said "both gates"; a gate that was tested at the base and is untested after a refactor is a coverage
regression on specified behaviour, invisible to coverage percentages (the line still runs).

**How to apply:** when a refactor moves a gate, find the base's test for it (`git grep -n matchMedia <base> -- '*.test.*'`)
and demand an equivalent one where the gate now lives. Related: [[view-transition-css-probe-and-brightness-flash]].
