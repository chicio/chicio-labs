---
schemaVersion: 1
id: 01a2bd01-0e72-7030-bb3b-30cb9413f8ac
title: view-transition-overlapping-runs-attribute-race
summary: a View Transition scoped by an attribute on <html> loses its styling when a second run starts before the first finishes; the first run's finally removes the second's attribute. Live probe recipe via an addInitScript wrapper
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

Rule: when a diff scopes View Transition CSS with an attribute on `<html>` that each run sets before
`document.startViewTransition` and removes in `finally`, ask what happens when a second run starts while the first is
still animating. `startViewTransition` skips the running transition, so the first run's `finished` settles right away
and its `finally` removes the attribute that the second run has just set. The second transition then plays the UA
default 250 ms crossfade (plus-lighter, no scoped ground). The final state is still correct (attribute gone, each
update ran once), so jsdom tests and a motion-off e2e never see it.

Seen on the Simulation Threshold (2026-12-10): Escape during the 1 s spin-in started the way out (after a 240 ms
collapse); the MutationObserver log read `[2192,"out"],[2192,null]`, and the out transition's animations were all
`-ua-view-transition-*`. It was non-blocking, since it is cosmetic and only happens when the visitor leaves during the spin. The fix shape is to remove the
attribute only if it still holds this run's value (or a per-run token), or to make the second run wait for the first.

Live probe recipe (no e2e config needed): `npx next start -p <free port>` over the worktree's existing `.next` (check
`.next/BUILD_ID` mtime is after the head commit), then a scratchpad Playwright script whose `context.addInitScript`
wraps `Document.prototype.startViewTransition` to record per run: the attribute at call time, update count, DOM before
and after the update, `document.getAnimations().filter(a => a.effect?.pseudoElement)` names at `ready`, and the
attribute after `finished`. Observe attribute changes with `new MutationObserver(...).observe(document, { attributes:
true, subtree: true, attributeFilter: [...] })`: an init script runs before `<html>` exists, so observing
`document.documentElement` throws and silently kills the wrapper installed after it. Use `newContext({ reducedMotion:
"reduce" })` to check the OS gate. Stop the server by its pid when done.

**Why:** both the specified properties ("attribute gone after every run", "update runs once") held, yet the way out
lost its fade-to-black in a reachable sequence that no check exercises.

**How to apply:** any shared global flag (html attribute, body class, CSS variable) set and cleared per async run: race
two runs. Related: [[view-transition-css-probe-and-brightness-flash]], [[raf-animation-probe-with-playwright-clock]].
