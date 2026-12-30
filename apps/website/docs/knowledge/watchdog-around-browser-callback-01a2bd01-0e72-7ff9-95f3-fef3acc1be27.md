---
schemaVersion: 1
id: 01a2bd01-0e72-7ff9-95f3-fef3acc1be27
title: watchdog-around-browser-callback
summary: an unreproducible "callback never ran" e2e red fixed with a timer watchdog — what to check, and why a vi.getTimerCount() kill of its clearTimeout is really an equivalent mutant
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

When an implementer cannot reproduce a red e2e (a browser callback such as a View Transition update that never ran) and
hardens it with a watchdog timer that runs the callback itself, judge the watchdog, not the missing root cause:

- The callback must be once-guarded (a flag set BEFORE calling it, so a throw from the browser's call still blocks the
  watchdog's), the timer cleared in `finally`, and the watchdog's own throw caught and logged (a timer callback has no
  caller to reject to).
- The grace must not be a disguised timeout bump: compare it to the e2e wait. A grace under the assertion's timeout is
  a product fix (the user is no longer stuck), not masking; a raised `expect` timeout or a retry is masking.
- Diff the spec for changed `expect`s and timeouts; a network refusal added in `beforeEach` is fine when nothing asserts
  that traffic and the files are absent from the repository (prove both with `git ls-files` and a grep).
- Name the cosmetic trade-off: if the real browser call arrives after the grace, the update has already run, so the
  transition animates the new state into itself.

**Mutation ruling:** removing the `clearTimeout` inside the once-guarded function is observably equivalent (the guard
makes the late fire a no-op, `finally` clears it anyway). A test "killing" it with `vi.getTimerCount()` pins an internal
timer: the claim is true, so it is not a false kill, but note it as non-blocking, never demand it.

**Why:** seen on the FF7 Simulation Integration Review round 2 (2026-12-10), runThreshold's 1 s watchdog after ~600
failed repro runs; the gate went green and the round-1 direction was met.

**How to apply:** at a re-review of a red gate the implementer could not pin. Related: [[prior-round-findings-in-workflow-journal]],
[[effect-cleanup-mutant-equivalence]].
