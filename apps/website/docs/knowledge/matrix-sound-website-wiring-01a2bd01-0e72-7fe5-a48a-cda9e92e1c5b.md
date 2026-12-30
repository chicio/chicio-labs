---
schemaVersion: 1
id: 01a2bd01-0e72-7fe5-a48a-cda9e92e1c5b
title: matrix-sound-website-wiring
summary: "Website side of the Matrix sound: where each sound is wired and the test/e2e gotchas (after follow-up 2: no 404 control, no panel switch)"
type: implementation
status: active
topics:
  - e2e
applies-to: []
origin:
  agent: chicio-labs-sdlc-implementer
  harness: claude-code
relations:
  - type: depends-on
    target: 01a2bd01-0e72-75ec-9eaf-a2a7ed16750a
sources: []
---

Website wiring: Terminal sounds in `use-terminal-store.ts` via `lib/sound/terminal-key-sound.ts`; Easter Egg overlay store calls
`requestRainSoundSilence()` keyed on `isOpen`. Follow-up 2 (2026-12-11) removed the 404 control (`not-found-rain-sound`), the
Matrix Rain panel's "Rain sound" switch and their tracking actions: the Rain Sound plays wherever the rain falls (the 404's
`MatrixRain` included). The Simulation has one Sound switch and one `Sound: on|off` location button; Y writes "on".

**Gotchas:** in jsdom `new DOMException(...)` is NOT `instanceof Error`. The palette's "Customize Matrix Rain" item needs WebGPU, so
e2e opens the panel by dispatching `matrix-rain-panel-open`. Audio files are aborted in `e2e/fixtures.ts`, but synthesized Web Audio
still runs: `e2e/rain-sound.spec.ts` counts drops by wrapping `AudioBufferSourceNode.prototype.start` (3-arg calls) in an init
script; it works in Chromium and WebKit after one click. Seed `fabrizioduroni_cookieConsent` with `addInitScript`. A throwaway
Playwright config must sit inside `apps/website/` (delete it after); run it against `next start -p <free port>` with dummy env.

**Follow-up 4:** the root layout renders `RainSoundFiles` (design-system-next binding, void store with an effect calling
`configureRainSoundFiles` for `/media/audio/rain-sound-room.mp3` and `-boom.mp3`; Fabrizio commits the files). `rain-sound.spec.ts` now
counts chirps (oscillator starts), serves silent WAVs for the two URLs at page level to see the boom once and the room slices.

**Follow-up 5 (2026-12-12):** the Binding is now `design-system-next/matrix-background-music` (`MatrixBackgroundMusic`, void store calling
`useMatrixBackgroundMusic` with the two `/media/audio/rain-sound-*.mp3` URLs), rendered once in the root layout. The Easter Egg overlay and
the Simulation host (for as long as it is mounted) call `requestMatrixBackgroundMusicSilence()`. `e2e/matrix-background-music.spec.ts` (renamed
from `rain-sound.spec.ts`) also covers client-side navigation (filters count stays 3, files fetched once), boom once per tab (reload vs
`context.newPage()`), the Konami egg silence, and motion off still playing. WebKit passes all but the CDP-only `readWithoutGesture` test.
`e2e/matrix-rain-panel.spec.ts` still says "no rain sound switch" (unowned, still true).
