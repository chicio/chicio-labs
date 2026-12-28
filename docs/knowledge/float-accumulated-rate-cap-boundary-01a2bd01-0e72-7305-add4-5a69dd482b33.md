---
schemaVersion: 1
id: 01a2bd01-0e72-7305-add4-5a69dd482b33
title: float-accumulated-rate-cap-boundary
summary: a generator that accumulates `step += 1/rate` and caps with `step - last >= 1/N` misfires at rates that are multiples of N; the count drifts with the clock origin; replay the real module from non-zero origins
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

When a scheduler accumulates time as a float (`step += 1 / stepRate`) and limits events with a spacing cap
(`step - lastNote >= 1 / MAX_PER_SECOND`), every rate that is a whole multiple of the cap's rate puts the cap exactly
on a Step boundary. Whether the comparison passes is then decided by rounding, and the rounding depends on the
magnitude of the clock (`AudioContext.currentTime` grows for as long as the page is open). Measured on the Rain Sound
generator (2026-12-11): at 6 Steps/s with a note due on every Step it gave 182 to 266 notes a minute instead of 360,
and at 12 Steps/s 222 to 322 depending on the origin. Non-multiples (10, 14, 28) were stable to +/-1.

The tell is a boundary mutant (`>=` to `>`) labelled "equivalent, differs only when exactly one interval apart in
floating point". That exact case is the common one at those rates, and the tests chose rates (5, 10, 20) and a zero
origin that never reach it.

**Why:** tests that start every window at 0 and pick "nice" rates hide it, and coverage plus Stryker both read green.

**How to apply:** for any time-accumulating generator with a cap or threshold, run the real module with
`node --experimental-strip-types` (type-only imports are erased, so a pure `.ts` file loads directly) from several
clock origins (0, 100.1, 1234.5678, 3600.25), at rates that divide evenly into the cap, and compare counts. Direction
for the fix: count whole Steps as integers, or compare with a tolerance. Related:
[[verify-mutation-claims-in-a-shadow-src-tree]], [[relative-metric-pinned-at-its-extreme]].

**Re-reviewing the whole-Steps fix:** an integer `stepsSinceNote >= ceil(rate / N)` is stable across origins, but the
counter holds the OLD rate's Steps when the rate changes between two calls on one generator (the player keeps one
generator across settings changes): 30 to 6 Steps/s gave one 0.1 s gap and 7 notes in a second. One extra note per
change is no flood, so non-blocking; probe it by switching `stepRate` mid-stream in the same replay script. A test of
the silence between windows that uses 0.2 of a Step cannot tell `Math.floor` from `Math.round`; it needs a fraction
above 0.5. And run `npx prettier --check` again: the fix round's new `it.each` lines were format-red
([[run-prettier-check-in-unit-review]]).
