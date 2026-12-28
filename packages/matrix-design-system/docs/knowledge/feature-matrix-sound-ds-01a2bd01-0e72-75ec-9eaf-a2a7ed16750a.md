---
schemaVersion: 1
id: 01a2bd01-0e72-75ec-9eaf-a2a7ed16750a
title: feature-matrix-sound-ds
summary: "Matrix sound in the design system through follow-up 5: the Matrix Background Music (formerly Rain Sound) = film room + boom + chirps (F3), one host-mounted player; test/mutation/loudness gotchas"
type: implementation
status: active
topics: []
applies-to:
  - website
origin:
  agent: chicio-labs-sdlc-implementer
  harness: claude-code
relations: []
sources: []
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

**Follow-up 4 (2026-12-11): the Rain Sound is F3** (room slices + opening boom + code chirps; the synthesized rain, `rain-drops`,
`rain-noise` and the bed are gone). Files: `rain-intensity.ts` (kept maths: sanitize/intensity/columns/spread), `rain-chirps.ts`
(packet generator), `rain-room.ts` (slicer, equal-power curves, tone/level), `rain-sound-clips.ts` (fetch+decode once per URL, never
rejects, `claimRainSoundBoom` = once per page load), `rain-sound-chain.ts` (out, room tone/level, chirp bus with echo),
`state/rain-sound/rain-sound-files.ts` (`configureRainSoundFiles`, the one public export; the Website binds it in
`design-system-next/rain-sound-files`, rendered in the root layout). The player makes generators per session (a shared slicer would
make a restart wait for the old schedule); the room waits for the boom's outcome (up to the 3 s deadline) before choosing its start.
**Loudness** (real chain, OfflineAudioContext, Chromium = WebKit, master 0.8, mono downmix): Classic -32.6 dBFS, Overload -30.2
(page said -28.9/-27.0: the released room file is ~3.5 dB quieter than the page's bed x8), chirps alone -55.6/-49.4, boom peak -10.5.
Fake context: `FakeAudioContext.decode` (static) + `decodeAudioData`, `createDelay`, `setValueCurveAtTime`, `playbackRate`, `duration`.
Player tests: `serve({room, boom})` stubs fetch, `advanceAsync` flushes microtasks with fake timers. e2e counts chirps by wrapping
`OscillatorNode.prototype.start`, serves silent in-memory WAVs at page level; `readWithoutGesture` is CDP = Chromium-only (WebKit
project fails that one test); the suite's pageerror `...waiting` is Serwist with workers blocked, not the sound.

**Follow-up 5 (2026-12-12): the Rain Sound is now the Matrix Background Music.** Nothing follows the rain any more (falling registry,
`rain-intensity`, `setIntensity` glide, `configureRainSoundFiles` all deleted; `MatrixRain` plays nothing). Names: `sound/code-chirps.ts`
(`createCodeChirpGenerator`, `packetsBetween(from, to)`), `film-room.ts` (`ROOM_TONE`/`ROOM_LEVEL` constants), `matrix-background-music-
{level,gate,clips,chain,player}.ts`, `state/matrix-background-music/matrix-background-music-silence.ts`, hook
`useMatrixBackgroundMusic(files?)` (mounted once in the root layout by the Website binding). Fixed level `MUSIC_INTENSITY = 0.28`,
`MUSIC_SPREAD = 0.9`. The player's last release stops it in a `queueMicrotask` (a remount in the same commit, StrictMode included, keeps
the session): tests must `await Promise.resolve()` after a release, and `acquire...Player(files)` takes the files (latest wins). Boom
once per tab: `fabrizioduroni_matrixBackgroundMusicBoomPlayed` in sessionStorage + a per-load flag; throws -> once per page load.
**Test gotchas:** `FakeAudioContext.reset()` also resets `decode` (re-call `serve()` after it in a fresh-module test); simulate a second
page load with `vi.resetModules()` + dynamic import; stub a throwing sessionStorage with `vi.stubGlobal("sessionStorage", {getItem, setItem})`
(never spy on Storage.prototype: `writeSound` uses localStorage too). The room-level / chain count in e2e: wrap
`BaseAudioContext.prototype.createBiquadFilter` (3 per chain) to prove "no new chain" across client-side navigation. The audio files
`rain-sound-room.mp3`/`-boom.mp3` ARE committed (Fabrizio's) under `apps/website/public/media/audio/`; keep their names.
