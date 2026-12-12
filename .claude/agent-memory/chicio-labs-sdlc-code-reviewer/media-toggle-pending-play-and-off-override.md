---
name: media-toggle-pending-play-and-off-override
description: play/pause toggles over HTMLMediaElement.play() — a click during the pending promise, a late resolve after cleanup, and an explicit "play" that outlives a later Sound Preference "off"
metadata:
  type: feedback
---

When a hook exposes a visitor's play/pause `toggle` over `audio.play()` (the design system's `useSoundtrack`, and any
Website control built on it), check three races that unit tests with an instantly-resolving fake never reach:

- **Pending play.** A toggle keyed only on a `playing` state that is set in `.then()` treats a second click during the
  pending promise as "play" again and restarts the track. It needs a `starting` ref read at click time.
- **Late settle.** After the effect's cleanup (a pause click, a level change) the old promise can still resolve or
  reject. Without a per-run `cancelled` flag it sets `playing: true` or `blocked: true` on a stopped track. A ref
  shared across runs must be reset in the cleanup, or the next click is read as a pause.
- **Explicit choice vs a global "off".** A stored explicit `choice: "play"` that ignores the preference keeps playing
  after the visitor picks "off" elsewhere (the command palette). The fix is a render-time derived-state reset on the
  level change (`if (level !== previousLevel) { ... }`), which the React Compiler keeps as written.

**Why:** seen on the Matrix sound unit (2026-12-11). Round 1 flagged all three as non-blocking, and the fix round
added each with a test. The tests only bite when the fake's `play` returns a promise the test settles by hand
(`FakeAudio.playResult = () => new Promise(...)`).

**How to apply:** for any media toggle, mutate the `starting` check, each `cancelled` guard, and the cleanup's reset
in a shadow tree ([[verify-mutation-claims-in-a-shadow-src-tree]]). Check that some test fails on each. Related:
[[reopen-cycle-resets-and-guarded-listener]], [[always-mounted-overlay-stale-hook-state]].
