---
schemaVersion: 1
id: 01a2bd01-0e72-75f0-8f8e-2093d8580f2d
title: ff7-simulation-y-path-flake
summary: Intermittent e2e red on the FF7 Simulation Y-answer journeys, never reproduced in ~600 runs; what was hardened and why
type: implementation
status: active
topics:
  - e2e
applies-to: []
origin:
  agent: chicio-labs-sdlc-implementer
  harness: claude-code
relations: []
sources: []
---

The gate's e2e once failed `simulation.spec.ts` "asks the sound question and opens the Main menu once it is answered": panel stuck on "loading…" for 5 s on a healthy machine (the page before the Y click took 0.3 s). Not reproducible: serial full suite x3, 3/8/12 workers, 120 load average, the pair x40, a held (never answered) Prelude request: all green.

Facts worth keeping: the Prelude and swirl mp3 are NOT in the repo, so on the Y path `/media/audio/final-fantasy-7-prelude.mp3` is a 404 (fast, 2 ms, not a server hang); only Y journeys start it, as the way in finishes. `startViewTransition`'s update callback needs a rendered frame (4-14 ms normally, `ready` ~0.5-1 s later). A scratch run on port 3000 may have hit another tree's server (reuseExistingServer).

Hardening done (round 1 integration fix): `runThreshold` now runs the update itself after a 1 s watchdog (once-wrapped), and the spec aborts `**/media/audio/**` in beforeEach. Neither is proven to be THE cause: if it comes back, capture `html[data-threshold]` and the host chunk / simulation.json requests at the stall.

**Why:** unresolved flakes cost whole review rounds. **How to apply:** do not add retries or longer timeouts; if the stall returns, instrument with the page.addInitScript startViewTransition wrapper approach (log svt/update/ready).
