---
schemaVersion: 1
id: 01a2bd01-0e72-7721-bfe9-e8341b2a399a
title: persisted-once-flag-claimed-before-effect
summary: a "once per tab/visit" flag persisted (sessionStorage/localStorage) when the effect is CLAIMED, not when it happens, burns on every path where it never plays; widening a per-load flag to per-tab makes that loss outlive the page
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

When a diff widens a "once" guard from module memory (per page load) to storage (per tab or per visit), check WHERE the
flag is written. The Matrix Background Music's boom (`claimMatrixBackgroundMusicBoom`) writes its sessionStorage key at
session build, before the file is fetched; the boom can still be skipped (3 s decode deadline), lost (the session ends
before decode, the first gesture is a full-load link that unloads the page) or absent (no boom URL given). Per page load
that cost one page; per tab it costs the whole tab, and policy copy saying "has already played" overstates it.

**Why:** tests of such flags simulate the second load with `vi.resetModules()` after the effect DID play, so the
claim-vs-play gap is invisible to every unit and e2e test.

At Integration, look for a cross-unit path: a silence requester that mounts just after the first gesture. On
/videogames the first click or Enter is often the Simulation's entry. That click builds the session and claims the boom,
then the Simulation host's silence request ends the session before (or just after) the boom starts. The whole tab loses it.

**How to apply:** for any persisted once-flag, list the paths between claim and effect (deadline, unmount, unload,
hidden tab, missing asset) and ask whether the plan accepts losing the effect for the flag's whole lifetime. If the plan
already says "skipped if not ready in time / first start only", report it non-blocking with "write the flag when the
effect starts" as the direction; if it promises the effect happens once, it is blocking. See
[[privacy-copy-vs-real-storage-and-payload]] for checking the policy wording against the real key.
