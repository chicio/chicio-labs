---
schemaVersion: 1
id: 01a2bd01-0e72-7704-aec2-027fafb8caeb
title: feature-threshold
summary: The Threshold is now a View Transition (runThreshold + data-threshold attr + threshold.css), not a canvas swirl; entry terminal panel owns loading (2026-12-10, Revision 2 WU7)
type: implementation
status: active
topics: []
applies-to: []
origin:
  agent: chicio-labs-sdlc-implementer
  harness: claude-code
relations: []
sources: []
---

Revision 2 REPLACED the WebGL/2D-rain swirl Threshold (and its lib: shaders, swirl-renderer, timeline, twist, sound-prompt) with
`features/simulation/threshold/run-threshold.ts` + `threshold.css`: `runThreshold({direction, animated, soundUrl?, update})` sets
`data-threshold` ("in" | "out" | "crossfade") on `<html>`, calls `document.startViewTransition(update)`, removes the attribute in
`finally`; no support = `update()` at once. `lib/threshold/` keeps only `os-reduced-motion` and `play-swirl-sound`.
`Matrix2DCanvas` additions to the design system were reverted to `main`.

- The entry panel (`LoadSimulation`) is a terminal driven by the pure reducer `lib/simulation/entry-terminal.ts`; its store loads the host
  code + data (`load-simulation-assets.ts`: `import("./simulation-host")` + fetch, NOT next/dynamic, so the update can mount synchronously
  inside the transition via `flushSync`) and runs the "in" Threshold. The host takes `data` as a prop and runs the "out" Threshold.
- The DS `Button` type has no `ref` prop: find a prompt's buttons by `containerEl.querySelector('[data-prompt="start"] button')`.
- React synthetic events bubble through the host's portal to the panel: the reducer ignores y/n/Esc in `loading`/`open` stages.
  Ignore `event.repeat` on the panel's keys or holding Y answers the sound question too.
- Headless Chromium runs View Transitions: a Playwright screenshot ~150 ms after the click shows the page mid-spin (no WebGPU there, so the
  header rain in the old snapshot is NOT verifiable headless).
- `git reset --soft <base>` then path-by-path `git add`/commit to untangle commits: a plain `git commit` after `git rm`/`git checkout main --`
  commits everything staged.
- Mutation: website `--changed` run took ~2 min here (the old 4-minute dry-run note no longer held); explicit `path:start-end` form is fast.
- The DS `Matrix2DCanvas` revert shows up as a "changed line" in `--changed`; its survivor is main's untested code (accept).
