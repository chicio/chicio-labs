---
schemaVersion: 1
id: 01a2bd01-0e72-7001-bc2c-e5084747733b
title: webgl-canvas-pipeline-review-checks
summary: WebGL2 effects fed by a 2D canvas (Threshold swirl over Matrix2DCanvas) — jsdom fakes the GL and e2e runs motion-off, so compile the GLSL in headless Chromium, mutate the source/target canvas swap, and check dispose() vs restart
type: pitfall
status: active
topics:
  - e2e
  - webgl
applies-to:
  - matrix-design-system
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

When a diff adds a WebGL2 renderer that samples another canvas (the Threshold's swirl in
`apps/website/src/lib/threshold/swirl-renderer.ts`, fed by the design system's `Matrix2DCanvas` via `onCanvas`), no
check ever runs the real GPU path: jsdom has no WebGL2 (the renderer is tested against a Proxy fake `gl`), and the
Simulation's e2e runs with the Motion Preference off, i.e. the crossfade path. A broken shader or a miswired canvas
silently falls back to the crossfade, and every gate stays green.

Three checks:

- **Compile and render the GLSL for real.** Bundle the lib files with `node:module`'s `stripTypeScriptTypes` (strip
  `import`/`export` lines), inject into `page.addScriptTag` in headless Chromium (`@playwright/test` from the
  worktree, launch args `use-angle=swiftshader`, `enable-unsafe-swiftshader`), paint a 2D canvas with a known quadrant
  and `readPixels` the output: proves compile/link, orientation (2D canvas rows are flipped on upload) and that cover=1
  is black. Port-free and build-free.
- **Swap the two canvases** (`createSwirlRenderer(swirl, rain)` → `(rain, swirl)`, or the two setters in JSX). Tests
  asserting "two different canvases" pass; in a browser the 2D canvas refuses a `webgl2` context, so the swirl never
  shows. Demand an identity assertion against the canvas the rain handed over. See [[paired-variant-swap-mutant]].
- **dispose() with `WEBGL_lose_context.loseContext()` kills the canvas for good**: re-creating a renderer on the same
  canvas returns null (verified in Chromium). An effect that restarts on a prop change (`direction`) while the canvas
  stays mounted therefore degrades to the fallback and latches any "failed" flag. Ask whether the host can change
  that prop on a mounted instance, or key the canvases by it.

**Why:** found reviewing the Threshold (FF7 Simulation, 2026-12-10). The shaders were fine; the swap mutant survived
all 40 component tests.

**How to apply:** any diff under `lib/threshold/`, a new `getContext("webgl2")`, or a new `onCanvas`-style canvas
hand-over. Related: [[verify-mutation-claims-in-a-shadow-src-tree]].
