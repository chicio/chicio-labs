---
name: waituntil-promise-must-cover-the-send
description: When a diff moves a fire-and-forget send under NextFetchEvent.waitUntil/after, demand a test that the returned promise settles only after fetch settles; the old `fetch(...).catch(() => {})` form survives "calls fetch" and "does not throw" tests
metadata:
  type: feedback
---

Rule: a proxy test asserting `waitUntil` received the tracker's promise proves only the wiring. The tracker itself
needs a test where the mocked `fetch` returns a deferred promise and the tracker's promise is still pending until that
deferred resolves. Without it, reverting to `void fetch(...).catch(() => {})` (the exact pre-change code) keeps every
test green while `waitUntil` keeps nothing alive.

**Why:** in traffic-measurement-fixes WU2, `trackAgentFetch` became `async` with `await fetch` in a try/catch. The
shadow-tree mutant `await fetch(` -> `void fetch(` plus `});` -> `}).catch(() => {});` passed all 36 tracking and proxy
tests. Dropping `await` alone (leaving the rejection unhandled) is caught by vitest's unhandled-rejection check, which
makes the gap easy to miss if you only try the obvious mutant.

**How to apply:** run the fire-and-forget mutant in a shadow tree ([[verify-mutation-claims-in-a-shadow-src-tree]]);
if it survives, the missing settle-after-send test is blocking, since keeping the send alive is the plan item.
