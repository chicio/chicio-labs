---
name: feature-matrix-sound-ds
description: Matrix sound in the design system (WU1): engine, Rain Sound player, default level, gotchas found while testing
metadata:
  type: project
---

Design system owns the sound (ADR-0004): `src/sound/` (audio-engine singleton, terminal-sounds, rain-notes generator,
rain-sound-gate, rain-sound-player), `src/state/rain-sound/` (switch, silence requests, falling-rain registry),
`useRainSound` reports each `MatrixRain`; one refcounted player for the page. Sound Preference default is now
`effects-and-music` (`readSound()`), `hasChosenSound()` unchanged, SSR snapshot of `useSoundStore` still "off".

**Gotchas**
- `begin()` of the player ticks immediately, so a test that registers a first reader then a second sees notes from the first.
- Stryker dry run catches order/randomness flakes (player seeds from Math.random); run a test file several times before mutation.
- Capped `while` loops in the generator make several Stryker timeouts that are genuinely infinite loops (label killed).
- Unowned `site-command-palette.test.tsx` pins the old "off" default; the WU file list missed it (report as blocker, do not edit).
