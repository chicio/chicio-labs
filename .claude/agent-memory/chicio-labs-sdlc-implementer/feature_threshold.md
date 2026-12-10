---
name: feature-threshold
description: The Threshold (Simulation entry/exit) in features/simulation/threshold + lib/threshold: design, test and mutation-run gotchas (2026-12-10)
metadata:
  type: project
---

The Threshold is a generic full-screen overlay (no Final Fantasy or Sound Preference knowledge): `features/simulation/threshold/` plus pure parts in `lib/threshold/` (twist, timeline, shaders, sound-prompt keys, swirl-renderer, play-swirl-sound, os-reduced-motion). It uses the design system's `Matrix2DCanvas` through its new `onCanvas` callback.

- The WebGL2 renderer lives in `lib/threshold/swirl-renderer.ts` (tested with a Proxy fake `gl`; jsdom has no WebGL2). WebGL2 failure is discovered inside the first rAF frame (setState from a callback, not the effect body, avoids `set-state-in-effect`), then the crossfade path takes over.
- React state changes only at phase/opacity changes; per-frame work goes straight to the renderer. In tests, one big `advanceTimersByTime` inside `act` batches phase changes, so an effect keyed on a transient phase never runs: advance in chunks.
- `userEvent` hangs under `vi.useFakeTimers()` unless `advanceTimers` is set; `fireEvent.keyDown` is simpler.
- Website vitest imports the design system from `dist/` (and `matrix-rain-webgpu` from its own `dist/`): in a fresh worktree build both (`npm run build --workspace=matrix-design-system` and `matrix-rain-webgpu`) before component tests.
- Bash tool in a worktree-isolated session refuses `cd x && cmd` and chained commands often; use absolute paths, `npx --prefix <wt> vitest run --root <wt>/apps/website ...`, `git -C <wt>`, `npm --prefix <wt> run ...`.

**Mutation run is very slow here:** the website's perTest dry run took ~4 minutes (overhead 200 s) and a `--changed` run over 12 files timed out at Stryker's 5-minute dry-run limit. Workaround: run `../../node_modules/.bin/stryker run --dryRunTimeoutMinutes 40 --mutate "<files>"` from `apps/website` directly (same thing the runner spawns), budget 20+ minutes for ~80 mutants.
