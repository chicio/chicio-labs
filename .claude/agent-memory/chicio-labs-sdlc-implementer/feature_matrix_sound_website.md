---
name: matrix-sound-website-wiring
description: Website side of the Matrix sound (WU2): where each sound is wired and the test/e2e gotchas met doing it
metadata:
  type: project
---

Website wiring (2026-12-11, PR stacked on #918): Terminal sounds in `use-terminal-store.ts` via `lib/sound/terminal-key-sound.ts`
(Tab clicks only when it completes); Rain sound switch in the panel store (own key via `writeRainSound`); Easter Egg overlay
store calls `requestRainSoundSilence()` in an effect keyed on `isOpen`; 404 music is `features/not-found-soundtrack/` over
`useSoundtrack` + `lib/sound/soundtrack-control.ts` (a `pressed` flag keeps the control after a pause).

**Gotchas:** in jsdom `new DOMException(...)` is NOT `instanceof Error`, so `useSoundtrack`'s `blocked` stays false: reject with
`Object.assign(new Error(), { name: "NotAllowedError" })` in tests. The palette's "Customize Matrix Rain" item needs WebGPU, so
e2e opens the panel by dispatching `matrix-rain-panel-open` (retry until the lazy chunk mounts). A server `online` snapshot of
`false` makes SSR render no sound UI at all (no flash). Audio is aborted at context level in `e2e/fixtures.ts`.
