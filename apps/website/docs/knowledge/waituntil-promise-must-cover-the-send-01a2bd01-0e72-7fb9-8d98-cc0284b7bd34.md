---
schemaVersion: 1
id: 01a2bd01-0e72-7fb9-8d98-cc0284b7bd34
title: waituntil-promise-must-cover-the-send
summary: When a diff moves a send under NextFetchEvent.waitUntil or next/server after(), demand tests that the promise settles only after the send settles, at every hop (sender, after callback, awaited limiter writes); fire-and-forget forms survive "calls fetch" and "does not throw" tests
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

Rule: a proxy test asserting `waitUntil` received the tracker's promise proves only the wiring. The tracker itself
needs a test where the mocked `fetch` returns a deferred promise and the tracker's promise is still pending until that
deferred resolves. Without it, reverting to `void fetch(...).catch(() => {})` (the exact pre-change code) keeps every
test green while `waitUntil` keeps nothing alive.

The same holds one hop up, for a route handler's `after(callback)`: Next hands only the callback's RETURNED promise to
`waitUntil` (see `after.md` in the Next docs, "waitUntil(promise)"). Route tests that mock `after` and then
`await callback()` before asserting the send was called do NOT pin it: the mutant
`after(() => { void work().catch(() => {}); })` passes, because the mocked work settles within the microtasks the
loop's `await` yields. Likewise an "awaited" Redis write (`await setExpirationFor(...)`) survives as
`void setExpirationFor(...).catch(() => {})` unless a test holds it on a deferred promise.

**Why:** in traffic-measurement-fixes WU2, `trackAgentFetch` became `async` with `await fetch` in a try/catch. The
shadow-tree mutant `await fetch(` -> `void fetch(` plus `});` -> `}).catch(() => {});` passed all 36 tracking and proxy
tests. In anonymous-page-views WU1 the sender had its settle test, but the `/api/page-view` after-callback mutant passed
all 22 route tests and the un-awaited EXPIRE passed all 7 limiter tests. Dropping `await` alone (leaving the rejection
unhandled) is caught by vitest's unhandled-rejection check, which makes the gap easy to miss if you only try the
obvious mutant.

One-line mutants for the re-review (BSD `sed`, no newline needed): `after(async () => { void work().catch(() => {}); })`
(an async wrapper fails on an assertion, while the plain block body fails only with a TypeError on `undefined.then`).
For an awaited guard such as `if (!(await check())) { return; }`, use
`if (void check().then((ok) => ok && send()).catch(() => {}) === undefined) { ...return }`. A route test that calls the
mocked `after`'s callback directly, holds each mock on a deferred promise and checks "still pending, then settled"
killed all four mutants in round 2.

**How to apply:** run the fire-and-forget mutant at EVERY hop in a shadow tree
([[verify-mutation-claims-in-a-shadow-src-tree]]): sender, the after/waitUntil callback, and any write the plan or a
doc comment calls "awaited". If one survives, the missing settle-after-send test is blocking, since keeping the send
alive is the plan item.
