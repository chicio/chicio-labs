---
schemaVersion: 1
id: 01a2bd01-0e72-7d5e-9dcd-e9b9f952a2b4
title: view-transition-css-probe-and-brightness-flash
summary: View Transition CSS (::view-transition-old/new) can be probed port-free on file:// by pausing document.getAnimations() at a time; filter brightness() never makes a black or pure-blue snapshot white
type: pitfall
status: active
topics: []
applies-to: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

Rule: when a diff animates a View Transition with CSS and the plan names a visual ("white flash", "black ground",
"spins 1.5 turns"), do not trust jsdom tests or the implementer's word. Probe it port-free and look at frames.

Recipe (no build, no port): a scratchpad `page.html` linking a COPY of the diff's stylesheet, a stand-in for the new
screen using the real colour tokens, and a Playwright script (`node_modules/playwright/index.mjs` of the worktree) that
sets the scoping attribute on `<html>`, calls `document.startViewTransition(update)`, awaits `ready`, then
`document.getAnimations().forEach(a => a.pause())` and, per frame, `a.currentTime = ms` + `page.screenshot`. Chromium
exposes the pseudo-element animations there (`threshold-spin-away ::view-transition-old(root)`), so every keyframe is
reachable deterministically.

Trap seen: a "white flash" built as `filter: brightness(14)` on `::view-transition-new(root)`. brightness multiplies
each channel, so a black ground stays black and a pure-blue materia-ui window (`--mako-win-tl: #0000b0`, ground
`#000`) turns saturated `#0000ff`: the peak frame was black + bright blue, no white anywhere. A real white flash needs
white that does not come from the snapshot (a white ground the new image fades in over, or an overlay).

Fix shape that passed the re-probe: a keyframed `background-color` on `::view-transition` (black until 69.9%, white
from 70%) plus the new snapshot held at opacity 0 until 70%, then fading in. For numeric evidence instead of eyeballing,
decode each `page.screenshot()` buffer into a canvas inside the page and print corner/centre pixels per frame (black
corners mid-spin, 254 at 701 ms, back to the snapshot's colours by 990 ms).

Also seen in the same diff: a CSS-text test that "keeps the spin behind @media (prefers-reduced-motion)" by
`css.split("@media ...")[1]` and `toContain("threshold-spin-away")`. The `@keyframes` after the block contain every
name, so the test passes with the rules moved out of the block or the query widened: vacuous. A non-vacuous version
brace-matches the one `@media` block's body and asserts each `animation: <name>` is inside it and absent outside;
mutate it twice (widen the query; close the block early with `} }` and delete its closer) to prove it.

**Why:** both defects passed lint, typecheck, 2000 green tests and an e2e run with the Motion Preference off (only the
crossfade path).

**How to apply:** any `::view-transition-*` or keyframed CSS in a diff: probe the plan's named frames; read every
CSS-text test for a split/contains that the keyframes section satisfies on its own. Related:
[[raf-animation-probe-with-playwright-clock]], [[os-reduced-motion-gate-untested-in-jsdom]].
