---
name: feature-matrix-sound-ds
description: Matrix sound in the design system after follow-up 2: synthesized rain Rain Sound, on/off Sound Preference; test/mutation gotchas
metadata:
  type: project
---

Design system owns the sound (ADR-0004). Follow-up 2 (2026-12-11): Sound Preference is `"on" | "off"` (`readSound`,
`writeSound`, `oppositeSound`; stored "off" = off, anything else = on). The Rain Sound is synthesized rain: `sound/rain-drops.ts`
(intensity, drop generator, pink-noise fill), `rain-noise.ts` (one buffer per context, WeakMap), `rain-sound-chain.ts` (bed + drops
through one output gain, `setIntensity` glides), `rain-sound-player.ts` (gate: sound on, visible, falling, not silenced). No switch,
no page request, `useSoundtrack` returns void. Old bells/echo/rain-notes are gone.

**Gotchas**
- `FakeAudioContext` in `test-utils/` now has `createBuffer`/`createBufferSource` and `BiquadFilter.Q`; chain gains order: master 0, out 1, drops 2, hissLevel 3, rumbleLevel 4, wobbleDepth 5.
- Loudness: an AnalyserNode downmixes stereo to mono (-3 dB vs per-channel RMS for uncorrelated noise); measured mono -31.7 (Classic) / -25.3 (Overload), per-channel -28.5 / -22.1. Bundle the real chain with esbuild into an OfflineAudioContext in Chromium and WebKit to measure.
- The generator's `MIN_GAP` guards an infinite loop when `random()` returns 0; `fillPinkNoise` clamps to -1..1.
- Equivalent mutants worth knowing: unreachable `readFallingRain() === null` and `engine === null` in the player (try/catch swallows), typed-array `i <= length`.
- `site-command-palette.test.tsx` (unowned) pins the Toggle Sound label cycle: it must be updated when the labels change; the whole-website Stryker dry run fails on it, so a WU that does not own it cannot run mutation without a temporary edit.

**Follow-up 3 (2026-12-11): no audio before the first gesture.** `getAudioEngine()` returns null until
`navigator.userActivation.hasBeenActive` (absent API = created on first request, as before); a context made after the gesture is
resumed in the same call (WebKit). The player waits on keydown/click/pointerup/touchend (capture, window), creates only the context
inside the gesture and builds noise + chain in a `setTimeout(0)` task, cancelled by `end()`. jsdom has no `userActivation`: use
`test-utils/user-activation.ts` (`stubUserActivation`). The audio engine no longer exports `isAudioRunning`/`subscribeAudioRunning`.
Baseline in Playwright Chromium logged 3 "AudioContext was not allowed to start" warnings on /blog; now 0 and 0 contexts before a click.
`npm run test:mutation -- <path>:<start>-<end>` uses a HYPHEN range; a colon range reports "skipped".
